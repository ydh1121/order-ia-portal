// Use the same grants to list a purchase, notify its participants and recheck a
// queued delivery. A buyer at some other site of the supplier is not a recipient.
export const purchaseMember = `((m.role='BUYER' AND m.org_id=o.org_id AND m.site_id=o.site_id)
 OR (m.role='OPERATOR' AND m.org_id=o.org_id)
 OR (m.role IN ('SUPPLIER','OPERATOR') AND m.org_id=json_extract(o.data_json,'$.supplierId')))`;
const quoteMember = `m.active=1 AND m.role='BUYER' AND m.org_id=q.org_id AND m.site_id=q.site_id AND s.verification='VERIFIED'`;

export function transactionNoticeVisible(memberships) {
  return `CASE
    WHEN json_extract(n.data_json,'$.route')='purchases' THEN EXISTS(
      SELECT 1 FROM order_operation o JOIN ${memberships} m ON m.actor_id=n.actor_id AND m.active=1
      WHERE o.kind='purchase' AND o.id=json_extract(n.data_json,'$.entityId') AND ${purchaseMember})
    WHEN json_extract(n.data_json,'$.source.kind')='issued-quote' THEN EXISTS(
      SELECT 1 FROM r3_price_quote q JOIN r3_business_site s ON s.org_id=q.org_id AND s.site_id=q.site_id
      JOIN ${memberships} m ON m.actor_id=n.actor_id WHERE q.id=json_extract(n.data_json,'$.entityId') AND ${quoteMember})
    ELSE 1 END`;
}

function issuedQuoteNotice(db, quoteId, now) {
  const message = {category:'quote', title:'새 견적이 발행됐어요', body:'내 견적에서 내용을 확인해 주세요.',
    route:'quotes', entityId:quoteId, source:{kind:'issued-quote'}};
  return db.prepare(`INSERT OR IGNORE INTO order_notification(id,actor_id,revision,data_json,created_at)
    SELECT ?,m.actor_id,1,?,? FROM r3_price_quote q JOIN r3_business_site s ON s.org_id=q.org_id AND s.site_id=q.site_id
    JOIN r3_membership m ON ${quoteMember} WHERE q.id=?`).bind('quote:'+quoteId, JSON.stringify(message), now, quoteId);
}

// A regular price-only installation can predate the product inbox migration.
// Only that explicit missing table allows a quote without its companion notice.
export async function saveIssuedQuote(db, insert, quoteId, now) {
  try {await db.batch([insert, issuedQuoteNotice(db, quoteId, now)]);}
  catch (error) {
    const missingInbox = [error, error?.cause].some(cause =>
      /\bno such table: (?:main\.)?order_notification\b/i.test(String(cause?.message || cause)));
    if (!missingInbox) throw error;
    await insert.run();
  }
}

const orderReceived = {BUYER:'주문을 접수했어요', SUPPLIER:'새 주문이 들어왔어요', OPERATOR:'새 주문이 접수됐어요'};
const purchaseTitles = {
  AWAITING_CASH:orderReceived, AWAITING_CARD:orderReceived,
  PAID:{BUYER:'주문 결제가 확인됐어요', SUPPLIER:'출고할 주문이 있어요', OPERATOR:'주문 결제를 확인했어요'},
  DISPATCHED:{BUYER:'주문한 계란이 출발했어요', SUPPLIER:'주문을 출고했어요', OPERATOR:'공급사가 주문을 출고했어요'},
  RECEIVED:{BUYER:'배송 완료를 확인했어요', SUPPLIER:'매장이 배송 완료를 확인했어요', OPERATOR:'매장이 배송 완료를 확인했어요'},
  CANCELLED:{BUYER:'주문이 취소됐어요', SUPPLIER:'납품 주문이 취소됐어요', OPERATOR:'주문이 취소됐어요'}
};

export function purchaseNotice(db, {entityId, revision, status, product, actorId, requestKey, now}) {
  const titles = purchaseTitles[status];
  const category = ['DISPATCHED','RECEIVED'].includes(status) ? 'delivery' : 'order';
  const message = role => JSON.stringify({category, title:titles[role], body:product, status, route:'purchases', entityId,
    ...(role==='SUPPLIER' && ['AWAITING_CASH','AWAITING_CARD','PAID'].includes(status) ? {priority:'urgent'} : {})});
  // A person with multiple matching grants receives a single actionable notice.
  return db.prepare(`INSERT OR IGNORE INTO order_notification(id,actor_id,revision,data_json,created_at)
    SELECT ?,m.actor_id,1,CASE WHEN MAX(m.role='BUYER') THEN ? WHEN MAX(m.role='SUPPLIER') THEN ? ELSE ? END,?
    FROM order_operation o JOIN r3_membership m ON m.active=1 AND ${purchaseMember}
    WHERE o.kind='purchase' AND o.id=? AND EXISTS(
      SELECT 1 FROM order_operation_event WHERE actor_id=? AND request_key=? AND kind='purchase' AND entity_id=o.id AND revision=?)
    GROUP BY m.actor_id`).bind(entityId+':'+revision, message('BUYER'), message('SUPPLIER'), message('OPERATOR'), now,
      entityId, actorId, requestKey, revision);
}
