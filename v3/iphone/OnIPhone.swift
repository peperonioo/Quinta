// What only an iPhone does: Safari's bars, the Home Screen, the notch, the real keyboard, turning the
// phone, and opening without signal. Run by ../test-iphone.mjs, which serves the page and keeps the photos.
import XCTest

final class OnIPhone: XCTestCase {
    let page = URL(string: ProcessInfo.processInfo.environment["QUINTA"]!)!
    let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"), home = XCUIApplication(bundleIdentifier: "com.apple.springboard"), quinta = XCUIApplication(bundleIdentifier: "com.apple.webapp")
    var app: XCUIApplication!, place = ""

    override func setUp() { continueAfterFailure = true; if XCUIDevice.shared.orientation.isLandscape { XCUIDevice.shared.orientation = .portrait } }

    // ── small tools
    func check(_ what: String, _ pass: Bool, _ saw: String = "") {
        print("\(pass ? "ok  " : "FAIL") \(place) · \(what) \(pass ? "" : saw)")
        if !pass { photo("fail-\(what)"); XCTFail("\(place): \(what) \(saw)") }
    }
    // Without this one there is no point in going on.
    struct Stop: Error {}
    func need(_ what: String, _ pass: Bool, _ saw: String = "") throws { check(what, pass, saw); if !pass { throw Stop() } }
    func send(_ path: String, _ body: Data? = nil) {
        var r = URLRequest(url: URL(string: path, relativeTo: page)!); r.httpMethod = "POST"; let sent = expectation(description: path)
        URLSession.shared.uploadTask(with: r, from: body ?? Data()) { _, _, _ in sent.fulfill() }.resume(); wait(for: [sent], timeout: 10)
    }
    func photo(_ name: String) { send("/__photo/" + (place + "-" + name).replacingOccurrences(of: "[^A-Za-z0-9]+", with: "-", options: .regularExpression), XCUIScreen.main.screenshot().pngRepresentation) }
    // GitHub's machines are ten times slower than a Mac. Patience costs nothing where things are quick.
    func until(_ time: Double, _ yes: () -> Bool) -> Bool { let end = Date() + time; while !yes() { if Date() > end { return false }; rest(0.5) }; return true }
    func rest(_ s: Double = 0.8) { Thread.sleep(forTimeInterval: s) }
    // By name and not by type: to iOS a button that stays pressed, like Guitar, is a switch.
    func button(_ name: String) -> XCUIElement { app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label == %@ AND elementType != %d", name, XCUIElement.ElementType.staticText.rawValue)).firstMatch }
    func reads(_ text: String, _ time: Double = 20) -> Bool { app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch.waitForExistence(timeout: time) }

    // Everything you need to play, on screen, inside the edges the phone leaves free and with nothing on top.
    func fits(_ when: String, _ names: [String] = ["Play", "Guitar", "Piano", "Triads", "Next shape"]) {
        rest(); let screen = app.windows.firstMatch.frame, bar = safari.buttons["MoreMenuButton"], upright = screen.height > screen.width, floor = app == safari && upright && bar.exists ? bar.frame.minY : screen.maxY - (upright ? 20 : 0)
        for n in names {
            let b = button(n), f = b.frame
            check("\(when): \(n) in view", b.exists && b.isHittable && f.minX >= 0 && f.maxX <= screen.maxX + 1 && f.minY >= 0 && f.maxY <= floor + 1, "\(f) in \(screen), floor \(floor)")
        }
        let last = button("Next shape").frame, neck = button("Guitar neck").frame; check("\(when): the last button is not cut", last.maxX <= neck.maxX + 3, "\(last) under \(neck)")
        photo(when)
    }

    // ── in Safari, as anyone gets there the first time
    func test1Safari() throws {
        place = "Safari"; app = safari; safari.launch(); rest(3); safari.open(page)
        if !reads("What are you playing?", 40) { safari.terminate(); rest(2); safari.launch(); rest(3); safari.open(page) }        // the first launch of a new iPhone can get lost
        try need("opens", reads("What are you playing?", 60))
        photo("start")
        button("A minor").tap(); let answers = reads("Most likely"); var again = ""
        if !answers { button("A minor").tap(); again = "and a second tap \(reads("Most likely") ? "does" : "does not either")" }        // still a failure, but one that says where to look
        check("a tap on the circle answers", answers, again); fits("one chord")
        button("F major").tap(); button("C major").tap(); fits("three chords");
        button("Play").tap(); check("plays", button("Stop").waitForExistence(timeout: 15)); button("Stop").tap(); check("stops", button("Play").waitForExistence(timeout: 15))
        button("Show more").tap(); rest(); button("Clear").tap(); check("Clear empties it", reads("What are you playing?"))
        typing("Dm7 G7", "Dm7"); fits("after typing")
        homes()
        turn()
        try install()
    }

    // ── on the Home Screen, where it runs by itself
    func test2HomeScreen() throws {
        place = "Home Screen"; app = quinta; start()
        try need("opens by itself", reads("What are you playing?", 60)); photo("start")
        button("A minor").tap(); check("answers", reads("Most likely")); button("D minor").tap(); button("E major").tap(); fits("three chords"); bottom()
        for n in 1...2 { quinta.terminate(); start(); check("cold start \(n): the chords are still there", button("Remove E").waitForExistence(timeout: 40)); fits("cold start \(n)"); bottom() }
        XCUIDevice.shared.press(.home); rest(2); start(); fits("back from another app"); bottom()
        typing("Bm7b5", "Bm7♭5", finger: false); fits("after typing"); bottom()
        turn(); bottom()
        rest(6); quinta.terminate(); send("/__dark"); start()                // the worker needs a moment to put everything away
        check("without signal it opens with the chords", button("Remove Bm7♭5").waitForExistence(timeout: 40)); fits("without signal"); bottom()
        button("Play").tap(); check("without signal it plays", button("Stop").waitForExistence(timeout: 15)); send("/__light")
    }

    // ── the long steps
    func start() {
        let icon = home.icons["Quinta"].firstMatch
        for _ in 0..<8 where !(icon.exists && icon.isHittable) { XCUIDevice.shared.press(.home); rest(1.5); if !(icon.exists && icon.isHittable) { home.swipeLeft(); rest(1.2) } }
        guard icon.exists else { return }
        icon.tap(); _ = quinta.wait(for: .runningForeground, timeout: 40); rest(1.5)
    }
    // The controls stay just above the line at the bottom: no lower, and with no empty strip under them.
    func bottom() {
        let gap = quinta.windows.firstMatch.frame.maxY - button("Guitar").frame.maxY
        check("the controls rest on the bottom edge", gap >= 22 && gap <= 34, "\(gap) points above it")
    }
    // With a finger, or the way VoiceOver does it: straight to the field, without a touch.
    func typing(_ chords: String, _ first: String, finger: Bool = true) {
        if button("Show more").exists { button("Show more").tap(); rest() }
        let field = app.webViews.textFields["Type chords"].firstMatch
        if finger { field.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() } else { field.tap() }
        rest(2); let tip = app.buttons["Continue"].firstMatch; if tip.exists { tip.tap(); rest() }        // a new iPhone explains its keyboard first
        let tall = app.windows.firstMatch.frame.height        // lower than this, the bar iOS floats over the keyboard covers it
        let up = until(15) { let f = field.frame; return f.width > 300 && f.maxY > tall * 0.4 && f.maxY < tall * 0.58 }; check("the field sits right on the keyboard", up, "\(field.frame) of \(tall)"); check("what you are playing stays in view", app.webViews.buttons["Songs and settings"].firstMatch.isHittable)
        let keys = app.keyboards.firstMatch; if app == safari { check("the keyboard comes up", keys.exists) }
        if keys.exists { check("and is not under it", field.frame.maxY <= keys.frame.minY + 1, "\(field.frame) under \(keys.frame)") }
        photo("typing"); field.typeText(chords + "\n"); rest(1)
        check("what you type is played", until(20) { button(first).exists || button("Remove " + first).exists }, app.webViews.buttons.allElementsBoundByIndex.map(\.label).suffix(12).joined(separator: ", "))
        check("the keyboard goes away", until(15) { !keys.exists })
    }
    func turn() {
        XCUIDevice.shared.orientation = .landscapeLeft; rest(1.5); fits("lying down", app == safari ? ["Play", "Songs and settings"] : ["Play", "Songs and settings", "Guitar", "Piano", "Triads"])        // Safari leaves so little height that the neck waits in the sheet
        XCUIDevice.shared.orientation = .portrait; rest(1.5); fits("upright again")
    }
    // Dm7 G7 is D dorian; the list under its name changes the home of those notes.
    func homes() {
        check("two chords can make a mode", reads("makes it dorian")); button("D dorian").tap(); rest(); photo("homes")
        let row = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'E phrygian'")).firstMatch
        check("the seven homes are listed", row.exists && row.isHittable, app.debugDescription); row.tap(); check("and one tap moves home", reads("makes it phrygian")); fits("another home")
    }
    func install() throws {
        safari.buttons["MoreMenuButton"].firstMatch.tap(); rest(1)
        let share = safari.descendants(matching: .any).matching(NSPredicate(format: "label == 'Share' OR label BEGINSWITH 'Share'")).firstMatch
        try need("Safari offers to share", share.waitForExistence(timeout: 40), safari.debugDescription); share.tap(); rest(1.5); photo("share")
        let add = safari.descendants(matching: .any).matching(NSPredicate(format: "label == 'Add to Home Screen'")).firstMatch
        _ = until(30) { add.exists }; for _ in 0..<5 where !(add.exists && add.isHittable) { safari.swipeUp(); rest(2) }
        try need("and to install", until(20) { add.exists && add.isHittable }, safari.debugDescription); add.tap(); rest(2); photo("add")
        let ok = safari.buttons["Add"].firstMatch, name = safari.textFields.matching(NSPredicate(format: "value == 'Quinta'")).firstMatch        // the form comes up empty and off while it fetches the icon
        try need("with the name Quinta", until(60) { ok.exists && ok.isEnabled && name.exists }, safari.debugDescription); ok.tap(); _ = until(30) { !ok.exists }; rest(2)
    }
}
