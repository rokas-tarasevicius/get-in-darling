// What macOS's built-in sound classifier hears in each file: is that really a laugh, a sob, a whisper?
// sounds a.wav b.wav ...   prints   a.wav<TAB>laughter=0.41 speech=0.99 ...
import AVFoundation
import SoundAnalysis

final class Best: NSObject, SNResultsObserving {
  var score: [String: Double] = [:]
  func request(_ request: SNRequest, didProduce result: SNResult) {
    guard let r = result as? SNClassificationResult else { return }
    for c in r.classifications where c.confidence > 0.03 { score[c.identifier] = max(score[c.identifier] ?? 0, c.confidence) }
  }
}
for path in CommandLine.arguments.dropFirst() {
  let name = (path as NSString).lastPathComponent, best = Best()
  if let file = try? SNAudioFileAnalyzer(url: URL(fileURLWithPath: path)), let ask = try? SNClassifySoundRequest(classifierIdentifier: .version1) {
    ask.windowDuration = CMTimeMakeWithSeconds(1.5, preferredTimescale: 48000)
    ask.overlapFactor = 0.75
    if (try? file.add(ask, withObserver: best)) != nil { file.analyze() }
  }
  print(name + "\t" + best.score.sorted { $0.key < $1.key }.map { "\($0.key)=\(String(format: "%.2f", $0.value))" }.joined(separator: " "))
}
