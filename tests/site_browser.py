"""Exercise the real IndexedDB save/delete cycle in a fresh local Chromium profile."""
import sys

from playwright.sync_api import expect, sync_playwright


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(locale="vi-VN", viewport={"width": 1150, "height": 900})
    page.set_default_timeout(5000)
    page.goto("http://127.0.0.1:5173", wait_until="networkidle")
    site = page.locator(".site")
    summary = site.locator(".sc-summary")
    freight, shifts = summary.locator("article").nth(0), summary.locator("article").nth(1)
    saved_photo = site.get_by_alt_text("Ảnh tại vị trí khảo sát")
    delete = site.get_by_role("button", name="Xóa ảnh", exact=True)

    def open_site():
        page.locator("button.nav.quick").filter(has_text="An Phú").first.click()
        page.locator(".tabs button").filter(has_text="Khảo sát").click()
        expect(summary).to_be_visible()

    def reload_after_commit(message):
        # React renders the new state before IndexedDB commits it. Only the
        # operation-specific status is emitted after its own write resolves.
        expect(page.locator(".toast")).to_have_text(message)
        page.reload(wait_until="networkidle")
        open_site()

    def report():
        with page.expect_download() as download:
            page.get_by_text("Xuất báo cáo", exact=True).click()
        return download.value.path().read_text(encoding="utf8")

    def check_signoffs():
        expect(freight).to_contain_text("Chờ xác minh")
        expect(freight).not_to_contain_text("Đã rà")
        expect(shifts).to_contain_text("Đã rà · KS-01")
        expect(shifts).to_contain_text("Thiếu 2 đêm")

    open_site()
    site.get_by_text("Nạp ví dụ VT-07").click()
    site.get_by_label("Người rà kết").fill("KS-01")
    for code in ["VT-07", "TC-03"]:
        summary.get_by_text("Xác nhận " + code).click()
    expect(summary.get_by_text("Đã rà · KS-01")).to_have_count(2)
    if len(sys.argv) > 1:
        summary.screenshot(path=sys.argv[1])

    site.get_by_label("Dòng báo giá").fill("Đã bao gồm phí trung chuyển")
    check_signoffs()
    expect(summary).not_to_contain_text("3,8%")
    site.get_by_label("Phạm vi người").select_option("included")
    site.get_by_label("Đã đối chiếu").check()
    expect(freight.locator("strong")).to_have_text("0 đ")
    expect(freight).to_contain_text("5%")
    reload_after_commit("Đã lưu đối chiếu báo giá")
    expect(site).to_contain_text("VT-07 mở lại")
    expect(shifts).to_contain_text("Đã rà · KS-01")
    out = report()
    assert "TC-03 • Thiếu 2 đêm" in out and "VT-07 • 0 đ" in out

    site.get_by_label("Người rà kết").fill("QS")
    summary.get_by_text("Xác nhận VT-07").click()
    upload = site.locator("input[type=file]")
    upload.set_input_files(dict(name="x.txt", mimeType="text/plain", buffer=b"bad"))
    expect(site.get_by_role("alert")).to_contain_text("Kiểm tra định dạng")
    expect(delete).to_have_count(0)
    png = summary.screenshot()
    upload.set_input_files(dict(name="private.png", mimeType="image/png", buffer=png))
    site.get_by_text("Lưu ảnh và rà lại VT-07").click()
    check_signoffs()
    reload_after_commit("Đã lưu ảnh khảo sát")
    check_signoffs()
    expect(saved_photo).to_be_visible()
    saved_photo.evaluate("image => image.decode()")
    expect(delete).to_be_visible()
    out = report()
    assert "Có ảnh đối chiếu" in out and "private.png" not in out and "base64" not in out

    # Reconfirm before deletion so that a stale VT-07 approval cannot pass.
    site.get_by_label("Đã kiểm tra trách nhiệm").check()
    site.get_by_label("Người rà kết").fill("QS")
    summary.get_by_text("Xác nhận VT-07").click()
    page.once("dialog", lambda dialog: dialog.dismiss())
    delete.click()
    expect(saved_photo).to_be_visible()
    expect(freight).to_contain_text("Đã rà · QS")
    page.once("dialog", lambda dialog: dialog.accept())
    delete.click()
    expect(site.locator("img")).to_have_count(0)
    check_signoffs()
    reload_after_commit("Đã xóa ảnh khảo sát")
    check_signoffs()
    expect(delete).to_have_count(0)
    expect(site.locator("img")).to_have_count(0)
    out = report()
    assert "TC-03 • Thiếu 2 đêm" in out and "Có ảnh đối chiếu" not in out
    page.set_viewport_size({"width": 390, "height": 844})
    assert site.evaluate("e => e.scrollWidth <= e.clientWidth + 1")
    browser.close()
    print("PASS: quote, photo save, cancel, delete, persistence, signoffs, report and mobile")

