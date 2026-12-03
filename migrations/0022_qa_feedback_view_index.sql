-- Primary screens load their feedback and current pin coordinates on demand.
CREATE INDEX IF NOT EXISTS qa_review_view ON qa_review_events (
  release,
  json_array(json_extract(data,'$.target.screen'),json_extract(data,'$.target.state'),json_extract(data,'$.target.variant'),json_extract(data,'$.target.viewport'),coalesce(json_extract(data,'$.target.mode'),'simple')),
  cursor
);
