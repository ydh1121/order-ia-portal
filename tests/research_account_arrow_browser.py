"""R44-6218-02 and R44-5650-02, painted arrows in the first account menu."""
from playwright.sync_api import expect


def check_account_arrow_palette(page):
    frame = page.frame_locator('#frame')
    panel = frame.locator('.obm-panel')
    trigger = frame.locator('[data-order-account-trigger]')
    keys = ('profile', 'notifications', 'manage')
    rows = {key: panel.locator(f'[data-obm-item="{key}"]') for key in keys}
    neutral, blue = 'rgb(97, 115, 135)', 'rgb(49, 93, 230)'
    samples = {}

    def measure(key, state):
        row = rows[key]
        hover = state == 'hover'
        color, shift = (blue, 2) if hover else (neutral, 0)
        arrow = row.locator('.obm-chevron > svg.obm-arrow')
        expect(arrow).to_have_css('stroke', color)
        expect(arrow).to_have_css('transform', f'matrix(1, 0, 0, 1, {shift}, 0)' if hover else 'none')
        sample = row.evaluate("""row => {
            const box = row.querySelector('.obm-chevron');
            const svg = box.querySelector('svg');
            const rect = svg.getBoundingClientRect();
            return {hover: row.matches(':hover'), keyboard: row.matches(':focus-visible'),
                width: innerWidth, size: [rect.width, rect.height],
                shift: rect.left - box.getBoundingClientRect().left,
                paths: Array.from(svg.querySelectorAll('path'), path => {
                    const css = getComputedStyle(path);
                    return [css.stroke, css.strokeWidth, css.vectorEffect];
                })};
        }""")
        assert sample['hover'] == hover and sample['keyboard'] == (state == 'keyboard'), (key, state, sample)
        assert sample['width'] == 390 and sample['size'] == [20, 20] and abs(sample['shift'] - shift) < .02, (key, state, sample)
        assert sample['paths'] == [[color, '1.7px', 'non-scaling-stroke']] * 2, (key, state, sample)
        samples.setdefault(key, {})[state] = sample

    page.emulate_media(reduced_motion='no-preference', forced_colors='none')
    page.mouse.move(1, 1)
    expect(panel).to_be_hidden()
    trigger.press('Enter')
    expect(rows['profile']).to_be_focused()
    for key in keys:
        expect(rows[key]).to_be_focused()
        measure(key, 'keyboard')
        # Observe each resting row while keyboard focus is on another row.
        if key == 'profile':
            measure('notifications', 'default')
            measure('manage', 'default')
        if key == 'notifications':
            measure('profile', 'default')
        if key != 'manage':
            page.keyboard.press('Tab')

    # Keep keyboard focus on a different row from the hovered target.
    for key in keys:
        if key == 'manage':
            page.keyboard.press('Shift+Tab')
            expect(rows['notifications']).to_be_focused()
        rows[key].hover()
        measure(key, 'hover')
    page.mouse.move(1, 1)
    rows['manage'].press('Escape')
    expect(panel).to_be_hidden()
    expect(trigger).to_be_focused()
    return samples
