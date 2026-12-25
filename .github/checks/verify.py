from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright

with ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{server.server_port}/"
    browser = pw.chromium.launch()
    for width in (390, 1280):
        page = browser.new_page(viewport={"width": width, "height": 850})
        page.set_default_timeout(6000)
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(origin) else route.abort())

        page.goto(origin + "test/login.html")
        assert page.evaluate("window.__revisionCodeTv === true")
        for password in ("incorrect", "bon"):
            page.locator("#auth-identifier-input").fill("demo")
            page.locator("#auth-password-input").fill(password)
            page.locator("button[type=submit]").click()
            if password == "incorrect":
                page.locator("#msg").get_by_text("Identifiants incorrects").wait_for()
        page.wait_for_url("**/accueil.html")
        page.wait_for_function("document.activeElement.tagName === 'A'")
        for _ in range(3):
            page.keyboard.press("ArrowRight")
            if page.locator("#serie:focus").count():
                break
        assert page.locator("#serie:focus").count()
        page.keyboard.press("Enter")
        page.locator("#serie").get_by_text("cliqué").wait_for()
        assert not errors, errors
        page.close()
    browser.close()
    server.shutdown()
