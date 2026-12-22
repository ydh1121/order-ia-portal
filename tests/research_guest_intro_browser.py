"""Exercise guest pagination and actual partial swipes in the current product document."""
import json
from pathlib import Path

from playwright.sync_api import expect


def positions(page):
    return page.locator('.ob.guest .ob-stage').evaluate("""async stage=>{
      await document.fonts.ready;
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
      const box=selector=>{
        const el=stage.querySelector(selector), r=el.getBoundingClientRect();
        if(!r.width || !r.height || !el.checkVisibility({opacityProperty:true,visibilityProperty:true}))
          throw Error('Missing intro content: '+selector);
        return {x:r.x,y:r.y,right:r.right,bottom:r.bottom};
      };
      const other=stage.querySelector('[data-intro-neighbor]');
      return {
        step:stage.closest('.ob').dataset.introStep, width:stage.getBoundingClientRect().width,
        y:[box('.ob-pages').y,box('.ob-login').y,box('footer [data-company-open]').y],
        footerBottom:box('footer [data-company-open]').bottom,
        copy:box('.ob-main > .ob-copy'), visual:box('.ob-main > .ob-visual'),
        neighbor:other && {step:other.dataset.introNeighbor,
          copy:box('[data-intro-neighbor] .ob-copy'),visual:box('[data-intro-neighbor] .ob-visual'),
          title:other.querySelector('h1').textContent, disabled:other.inert},
        overflow:document.documentElement.scrollWidth-innerWidth
      };
    }""")


def same_controls(initial, current):
    assert current['overflow'] <= 1, current
    assert all(abs(a-b) < .6 for a,b in zip(initial, current['y'])), (initial, current)


def settled(page, step):
    expect(page.locator('html')).to_have_attribute('data-product-state', f'guest-{step}')
    expect(page.locator('.ob-pages [aria-current]')).to_have_attribute('data-mf-intro', str(step))
    expect(page.locator('[data-intro-neighbor]')).to_have_count(0)
    expect(page.locator('.product-auth-sheet')).to_have_count(0)
    row = positions(page)
    assert row['step'] == str(step) and row['neighbor'] is None, row
    return row


def check_layout(page, width, height):
    # At 390x664 slide 4 used to lift all three controls 15px; on a 320x568
    # phone the pager alone moved. Compare all four with the same viewport.
    page.set_viewport_size({'width':width,'height':height})
    rows = []
    for step in range(1,5):
        if not page.locator(f'.ob.guest[data-intro-step="{step}"]').count():
            page.locator(f'.ob-pages [data-mf-intro="{step}"]').click()
        row = settled(page,step)
        rows.append(row['y'])
        same_controls(rows[0], row)
        assert row['y'][0] < row['y'][1] < row['y'][2], row
        assert row['footerBottom'] <= height + .5, row
    return rows


def check_swipe(page, touch, start, end, *, cancel=False, reduced=False):
    first = settled(page, start)
    # Start the reverse swipe directly on the card. Releasing must not also
    # activate it. All other drags begin on real text, not a slide boundary.
    source = '.ob-mode.card.simple' if start == 4 else '.ob-main > .ob-copy h1'
    box = page.locator(source).bounding_box()
    sign = 1 if end < start else -1
    x = round(box['x'] + box['width'] * (.5 if start == 4 else .80))
    y = round(box['y'] + box['height'] / 2)

    def send(kind, offset=0):
        points = [{'x':x+sign*offset,'y':y}] if kind in ('Start','Move') else []
        touch.send('Input.dispatchTouchEvent', {'type':'touch'+kind,'touchPoints':points})

    if touch:
        send('Start')
    else:
        page.mouse.move(x,y)
        page.mouse.down()
    samples = []
    for fraction in (.28,.47):
        distance = round(first['width']*fraction)
        if touch:
            send('Move', distance)
        else:
            page.mouse.move(x + sign*distance,y,steps=4)
        row = positions(page)
        samples.append(row)
        same_controls(first['y'],row)
        assert row['step'] == str(start), row
        neighbor = row['neighbor']
        if reduced:
            assert not neighbor and row['copy'] == first['copy'] and row['visual'] == first['visual'], row
            continue
        assert neighbor and neighbor['step'] == str(end) and neighbor['disabled'], row
        for part in ('copy','visual'):
            # Both real surfaces track the pointer by the same amount.
            delta = row[part]['x'] - first[part]['x']
            assert abs(delta - sign*distance) < 2, row
            assert abs(row[part]['x'] - neighbor[part]['x'] - sign*first['width']) < 2, row
            assert neighbor[part]['x'] < first['width'] and neighbor[part]['right'] > 0, row
    # After release the incoming content must continue to travel. Checking
    # the destination alone would also pass a jump straight to the next page.
    trace = None
    if not (cancel or reduced):
        trace = page.locator('[data-intro-neighbor]').evaluate_handle("""pane=>{
          const xs=[];
          function sample() {
            if (!pane.isConnected) return;
            xs.push(pane.querySelector('.ob-copy').getBoundingClientRect().x);
            requestAnimationFrame(sample);
          }
          sample();
          return xs;
        }""")
    if touch:
        send('Cancel' if cancel else 'End')
    else:
        page.mouse.up()
    final = settled(page, start if cancel else end)
    same_controls(first['y'],final)
    assert abs(final['copy']['x'] - first['copy']['x']) < .6, final
    offsets = []
    if trace:
        offsets = [round(abs(x-final['copy']['x']),2) for x in trace.json_value()]
        trace.dispose()
        assert any(.5 < x < offsets[0]-.5 for x in offsets), offsets
        assert all(b <= a+.5 for a,b in zip(offsets,offsets[1:])), offsets
        expect(page.locator('.ob-main > .ob-copy h1')).to_have_text(samples[-1]['neighbor']['title'])
    return {'start':start,'end':end,'touch':bool(touch),'cancel':cancel,'reduced':reduced,
            'samples':samples,'distanceToTarget':offsets}


def check_guest_intro(browser, origin, storage):
    context = browser.new_context(storage_state=storage, has_touch=True, reduced_motion='reduce')
    try:
        page = context.new_page()
        page.goto(origin+'/ia?view=research-r3&screen=onboarding&state=guest-1&preview=single')
        expect(page.locator('.ob.guest')).to_be_visible()
        layouts = {f'{w}x{h}':check_layout(page,w,h) for w,h in
                   [(320,568),(390,664),(390,721),(645,665),(1440,844),(390,844)]}
        page.locator('.ob-pages [data-mf-intro="1"]').click()
        cdp = context.new_cdp_session(page)
        swipes = [check_swipe(page,cdp,1,2,reduced=True)]
        page.emulate_media(reduced_motion='no-preference')
        swipes.extend([check_swipe(page,cdp,2,3,cancel=True),
                       check_swipe(page,None,2,3),
                       check_swipe(page,cdp,3,4),
                       check_swipe(page,cdp,4,3)])
        cdp.detach()
        out = Path(__file__).resolve().parents[1] / 'artifacts' / 'qa-mvp'
        out.mkdir(parents=True,exist_ok=True)
        (out / 'guest-slides.json').write_text(json.dumps({'layouts':layouts,'swipes':swipes},ensure_ascii=False))
        print('PASS guest 1–4 stationary controls, mouse and touch tracking, cancellation, card swipe and reduced motion')
    finally:
        context.close()
