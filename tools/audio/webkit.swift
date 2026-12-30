// Opens a page in Safari's own engine, without a window and without touching anybody's Safari, and prints what the page says.
//
//   swiftc -O tools/audio/webkit.swift -o data/work/audio/webkit
//   data/work/audio/webkit 'http://127.0.0.1:5180/dev/audio.html?render=1' 'return await window.__bl.check()' [seconds]
//
// The second argument is the body of an async function. Whatever it returns is printed as JSON. console.log and errors go to stderr.
import AppKit
import WebKit

final class Page: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
  let view: WKWebView, body: String
  init(body: String) {
    self.body = body
    let c = WKWebViewConfiguration()
    c.mediaTypesRequiringUserActionForPlayback = []
    c.websiteDataStore = .nonPersistent()
    let js = "for (const k of ['log','warn','error']) { const f = console[k]; console[k] = (...a) => { window.webkit.messageHandlers.say.postMessage(k + ': ' + a.map(String).join(' ')); f(...a); }; } addEventListener('error', (e) => window.webkit.messageHandlers.say.postMessage('page error: ' + e.message)); addEventListener('unhandledrejection', (e) => window.webkit.messageHandlers.say.postMessage('unhandled: ' + e.reason));"
    c.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    view = WKWebView(frame: NSRect(x: 0, y: 0, width: 1000, height: 700), configuration: c)
    super.init()
    c.userContentController.add(self, name: "say")
    view.navigationDelegate = self
  }
  func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage) { FileHandle.standardError.write(Data("\(m.body)\n".utf8)) }
  func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { FileHandle.standardError.write(Data("could not open: \(e)\n".utf8)); exit(2) }
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
    // Module scripts may still be loading: wait until the page says it is ready.
    let full = "for (let i = 0; i < 600 && !(window.__bl && window.__bl.ready); i++) await new Promise((go) => setTimeout(go, 100)); const run = async () => { \(body) }; return JSON.stringify(await run());"
    w.callAsyncJavaScript(full, arguments: [:], in: nil, in: .page) { r in
      switch r {
      case .success(let v): print(v as? String ?? "null"); exit(0)
      case .failure(let e): FileHandle.standardError.write(Data("failed: \(e)\n".utf8)); exit(1)
      }
    }
  }
}

let a = CommandLine.arguments
guard a.count > 2, let url = URL(string: a[1]) else { print("webkit <url> <script> [seconds]"); exit(64) }
let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let page = Page(body: a[2])
page.view.load(URLRequest(url: url))
DispatchQueue.main.asyncAfter(deadline: .now() + (Double(a.count > 3 ? a[3] : "") ?? 300)) { FileHandle.standardError.write(Data("out of time\n".utf8)); exit(3) }
app.run()
