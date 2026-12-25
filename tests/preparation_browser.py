"""Disposable Playwright profile. Run with app at 127.0.0.1:5173."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys

with sync_playwright() as pw:
    browser=pw.chromium.launch()
    p=browser.new_page(locale="vi-VN",viewport={"width":1340,"height":930})
    p.set_default_timeout(5000)
    p.route("**/*", lambda r:r.continue_() if r.request.url.startswith("http://127.0.0.1:5173/") else r.abort())
    p.goto("http://127.0.0.1:5173",wait_until="networkidle")
    def edit(name):
        p.locator("button.nav.quick").filter(has_text=name).first.click()
        p.locator(".tabs button").nth(1).click()
    panel=p.locator(".prep")
    def fill(label,value):
        panel.get_by_label(label).fill(value)
    for name,hours,priority in [("Bình Minh","4","7"),("823","4","6"),("An Phú","6","9")]:
        edit(name)
        fill("Giờ cần cho gói",hours)
        fill("Điểm ưu tiên",priority)
    fill("Quỹ giờ chung","6")
    fill("Số ngày yêu cầu","90")
    fill("Thư có hiệu lực từ","2027-01-08")
    fill("Đến hết ngày","2027-04-07")
    assert "Đủ ngày" in panel.inner_text() and "XL-01 · 6/6 giờ · 9 điểm" in panel.inner_text()
    p.get_by_title("Chỉnh sửa gói thầu").click()
    p.locator("dialog input[type=date]").fill("2027-01-10")
    p.get_by_text("Lưu thay đổi",exact=True).click()
    p.locator(".tabs button").nth(1).click()
    assert "Thiếu 2 ngày" in panel.inner_text()
    fill("Quỹ giờ chung","8")
    p.get_by_text("Đã lưu quỹ giờ",exact=True).wait_for()
    p.reload(wait_until="networkidle")
    edit("An Phú")
    def confirm(txt):
        for phrase in ["Thiếu 2 ngày","09/04/2027","GT-02 + XD-03 · 8/8 giờ · 13 điểm","Để sau XL-01"]:
            assert phrase in txt,txt[:1000]
    confirm(panel.inner_text())
    if len(sys.argv)>1:
        p.mouse.move(0,0)
        panel.screenshot(path=sys.argv[1])
    with p.expect_download() as single:
        p.get_by_text("Xuất báo cáo",exact=True).click()
    limited=Path(single.value.path()).read_text(encoding="utf8")
    assert "Phạm vi một gói" in limited and "XD-03" not in limited and "GT-02" not in limited
    p.once("dialog",lambda d:d.accept())
    with p.expect_download() as item:
        p.get_by_text("Xuất liên gói",exact=True).click()
    confirm(Path(item.value.path()).read_text(encoding="utf8"))
    for width in (390,768,1120):
        p.set_viewport_size({"width":width,"height":850})
        assert p.evaluate("document.body.scrollWidth<=innerWidth"),width
    print("PASS: deadline change, budget switch, three candidates, reload, export and small screens.")
    browser.close()
