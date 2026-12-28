from playwright.sync_api import sync_playwright
import os, json, datetime

client = "http://localhost:" + str(int(os.getenv("CLIENT_PORT", "5173")))
with sync_playwright() as pw:
    b = pw.chromium.launch(
        args=[
            "--use-fake-device-for-media-stream",
            "--use-fake-ui-for-media-stream",
            "--auto-select-desktop-capture-source=Entire screen",
            "--autoplay-policy=no-user-gesture-required",
        ]
    )

    def login(who):
        p = b.new_page()
        p.set_default_timeout(12000)
        p.on("pageerror", lambda e: print("ERROR", str(e)[:160]))
        token = p.request.post(
            "http://localhost:5000/auth/login",
            data=dict(
                userEmail=who + "@example.com", password=os.environ["DEMO_PASSWORD"]
            ),
        ).json()["data"]["accessToken"]
        p.add_init_script(
            'sessionStorage.setItem("accessToken",JSON.stringify('
            + json.dumps(token)
            + "))"
        )
        return p, {"Authorization": "Bearer " + token}

    h, H = login("instructor")
    s, S = login("student1")

    def api(path="", body=None, method="GET", headers=H):
        r = h.request.fetch(
            "http://localhost:5000/api/live" + path,
            data=body,
            method=method,
            headers=headers,
        )
        assert r.ok, (r.status, r.text()[:120])
        return r.json()["data"]

    course = next(c for c in api()["courses"] if "Full-Stack" in c["title"])
    title = "HTTP workshop " + str(datetime.datetime.now().timestamp())[-6:]
    id = api(
        "",
        dict(
            courseId=course["_id"],
            title=title,
            scheduledAt=(
                datetime.datetime.now(datetime.timezone.utc)
                + datetime.timedelta(hours=1)
            ).isoformat(),
        ),
        "POST",
    )["_id"]
    assert (
        h.request.get(
            "http://localhost:5000/api/live/" + id + "/attendance", headers=S
        ).status
        == 403
    )

    def click(p, t):
        p.get_by_role("button", name=t, exact=True).first.click()

    api("/" + id, dict(status="live"), "PATCH")
    for p in [h, s]:
        p.goto(client + "/live/room/" + id)
        click(p, "Join with mic and camera off")
        click(p, "Camera on")
        click(p, "Unmute")
    for p in [h, s]:
        p.wait_for_function(
            'Array.from(document.querySelectorAll(".cameras video")).filter(v=>v.videoWidth).length===2'
        )
        p.wait_for_function('document.querySelector("audio")?.currentTime>0')
    print("video and audio both directions")
    s.set_viewport_size({"width": 390, "height": 844})
    assert s.evaluate("document.documentElement.scrollWidth <= innerWidth")
    s.set_viewport_size({"width": 1280, "height": 720})
    h.wait_for_timeout(31000)  # Cross one attendance and access recheck.
    click(h, "Share screen")
    s.wait_for_function('document.querySelector(".screen video")?.videoWidth>0')
    print("screen transmitted")
    click(h, "Stop sharing")
    h.on("dialog", lambda d: d.accept())
    click(s, "Raise hand")
    h.get_by_text("· Hand raised", exact=False).first.wait_for()
    click(s, "Request screen share")
    click(h, "Allow sharing")
    click(s, "Share screen")
    h.wait_for_function('document.querySelector(".screen video")?.videoWidth>0')
    print("student share")
    click(h, "Record clip")
    s.get_by_text("● Recording").wait_for()
    s.get_by_placeholder("Write a message").fill("Can you see my screen?")
    click(s, "Send")
    h.get_by_text("Can you see my screen?", exact=False).first.wait_for()
    h.get_by_placeholder("Ask a yes/no question").fill("Is the demo clear?")
    click(h, "Ask")
    click(s, "Yes · 0")
    h.get_by_text("Yes · 1").wait_for()
    h.wait_for_timeout(2200)
    click(h, "Stop and save")
    h.get_by_text("Replay saved", exact=False).first.wait_for()
    print("saved")
    click(h, "Revoke sharing")
    s.wait_for_function('!document.querySelector(".screen video")')
    click(h, "Mute mic")
    s.get_by_role("button", name="Unmute", exact=True).wait_for()
    print("revocation + mute")
    click(h, "End class")
    s.get_by_text("Return to classes").wait_for()
    assert any(v.get("leftAt") for v in api("/" + id + "/attendance"))
    files = api("/" + id + "/replays", headers=S)
    r = s.request.get(
        "http://localhost:5000/api/live/" + id + "/replays/" + files[0]["_id"],
        headers=S,
    )
    assert r.ok and len(r.body()) > 1000
    s.goto(client + "/live")
    row = s.locator("article").filter(has_text=title).first
    row.locator("summary").first.click()
    row.get_by_role("button", name="Play", exact=False).first.click()
    s.wait_for_function('document.querySelector(".replay")?.videoWidth>0')
    print("playback OK")
