// Offline, bounded Vision adapter. Output only time, hand label and processing latency.
import Foundation
import AVFoundation
import Vision
import ImageIO

struct Sample: Codable {
    var t: Double
    var a: String
    var b: String
    var ms: Double
}
struct Trace: Codable {
    var hz: Double
    var samples: [Sample]
}
typealias Hand = VNHumanHandPoseObservation
let joints:[Hand.JointName]=[.wrist,.thumbCMC,.thumbMP,.thumbIP,.thumbTip,.indexMCP,.indexPIP,.indexDIP,.indexTip,.middleMCP,.middlePIP,.middleDIP,.middleTip,.ringMCP,.ringPIP,.ringDIP,.ringTip,.littleMCP,.littlePIP,.littleDIP,.littleTip]
func classify(_ hand: Hand) -> (CGFloat,String)? {
    guard let joints = try? hand.recognizedPoints(.all) else { return nil }
    func point(_ name: Hand.JointName) -> CGPoint? {
        guard let p = joints[name], p.confidence >= 0.45 else { return nil }
        return p.location
    }
    guard let wrist = point(.wrist) else { return nil }
    func distance(_ p: CGPoint) -> CGFloat { hypot(wrist.x-p.x, wrist.y-p.y) }
    let fingers: [(Hand.JointName,Hand.JointName)] = [
        (.indexPIP,.indexTip),(.middlePIP,.middleTip),(.ringPIP,.ringTip),(.littlePIP,.littleTip)]
    var pattern = ""
    for (near,far) in fingers {
        guard let n = point(near), let f = point(far), distance(n)>0.01 else { return (wrist.x,"unclear") }
        let ratio=distance(f)/distance(n)
        pattern += ratio>1.17 ? "1" : (ratio<1.06 ? "0" : "?")
    }
    let label = ["1111":"paper","0000":"rock","1100":"scissors"][pattern] ?? "unclear"
    return (wrist.x,label)
}
if CommandLine.arguments.count==3 && CommandLine.arguments[1]=="--photos" {
    let folder=URL(fileURLWithPath:CommandLine.arguments[2])
    let request=VNDetectHumanHandPoseRequest()
    request.maximumHandCount=1
    struct Row:Codable{let file:String;let label:String;let points:[Double];let ms:Double}
    let files=try ["paper","rock","scissors"].flatMap{try FileManager.default.contentsOfDirectory(at:folder.appendingPathComponent($0),includingPropertiesForKeys:nil)}.filter{$0.pathExtension=="png"}.sorted{$0.lastPathComponent<$1.lastPathComponent}
    guard files.count==2188 else {exit(2)}
    for file in files{
        try autoreleasepool {
            let start=ProcessInfo.processInfo.systemUptime
            var label="absent",points=[Double]()
            do{
                try VNImageRequestHandler(url:file,options:[:]).perform([request])
                if let hand=request.results?.first{
                    label=classify(hand)?.1 ?? "unclear"
                    let p=try hand.recognizedPoints(.all)
                    for j in joints{
                        let point=p[j]
                        points.append(Double(point?.location.x ?? 0))
                        points.append(Double(point?.location.y ?? 0))
                        points.append(Double(point?.confidence ?? 0))
                    }
                }
            }catch{label="error"}
            let sample=Row(file:file.deletingLastPathComponent().lastPathComponent+"/"+file.lastPathComponent,label:label,points:points,ms:1000*(ProcessInfo.processInfo.systemUptime-start))
            let data=try JSONEncoder().encode(sample)
            FileHandle.standardOutput.write(data+Data([10]))
        }
    }
    exit(0)
}
let splitView = CommandLine.arguments.count==4 && CommandLine.arguments.last=="--split"
let learned = CommandLine.arguments.count==3 || splitView
let bank:[Float] = try learned ? Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[2])).withUnsafeBytes { Array($0.bindMemory(to:Float.self)) } : []
if learned && (bank.count%211 != 0 || bank.count<1055 || bank.count>211*2200){exit(3)}
func identify(_ hand:Hand,_ aspect:Double) -> (CGFloat,String)? {
    if !learned{return classify(hand)}
    guard let p=try? hand.recognizedPoints(.all),let wrist=p[.wrist] else{return nil}
    let coords=joints.map{p[$0]?.location ?? .zero}
    func dist(_ i:Int,_ j:Int)->Double{hypot((coords[i].x-coords[j].x)*aspect,coords[i].y-coords[j].y)}
    let norm=max(dist(0,9),0.00001)
    var features=[Float]()
    for i in 0..<21 {for j in (i+1)..<21 {features.append(Float(dist(i,j)/norm))}}
    var closest=[(Float,Int)]()
    for row in stride(from:0,to:bank.count,by:211){
        var d:Float=0
        for i in 0..<210{let delta=bank[row+1+i]-features[i];d+=delta*delta}
        if closest.count<5 || d<closest[4].0{
            guard let k=Int(exactly:bank[row]),(0...2).contains(k) else{return nil}
            closest.append((d,k));closest.sort{$0.0<$1.0}
            if closest.count>5{closest.removeLast()}
        }
    }
    var votes=[0,0,0]
    for (_,k) in closest{votes[k]+=1}
    return (wrist.location.x,["rock","paper","scissors"][votes.firstIndex(of:votes.max()!)!])
}
guard CommandLine.arguments.count==2 || learned else { fatalError("Expected a local video path") }
let url=URL(fileURLWithPath:CommandLine.arguments[1])
let asset=AVURLAsset(url:url)
let duration=CMTimeGetSeconds(asset.duration)
guard duration.isFinite && duration>0 && duration<=300 else {
    FileHandle.standardError.write(Data("Use a readable clip up to five minutes.\n".utf8));exit(1)
}
let generator=AVAssetImageGenerator(asset:asset)
generator.appliesPreferredTrackTransform=true
generator.maximumSize=CGSize(width:960,height:960)
generator.requestedTimeToleranceBefore=CMTime(seconds:0.04,preferredTimescale:600)
generator.requestedTimeToleranceAfter=generator.requestedTimeToleranceBefore
let request=VNDetectHumanHandPoseRequest()
request.maximumHandCount=2
let hz=8.0
var samples=[Sample]()
for i in 0..<Int(ceil(duration*hz)) {
    autoreleasepool {
        let start=ProcessInfo.processInfo.systemUptime
        let t=Double(i)/hz
        var a="unclear",b="unclear"
        if let image=try? generator.copyCGImage(at:CMTime(seconds:t,preferredTimescale:600),actualTime:nil) {
            do {
                if splitView {
                    request.maximumHandCount=1
                    let width=image.width/2,height=image.height
                    func readSide(_ side:Int)throws->String{
                        guard let crop=image.cropping(to:CGRect(x:width*side,y:0,width:width,height:height)) else{return "unclear"}
                        try VNImageRequestHandler(cgImage:crop,orientation:side==0 ? .upMirrored : .up,options:[:]).perform([request])
                        guard let hand=request.results?.first else{return "absent"}
                        return identify(hand,Double(width)/Double(height))?.1 ?? "unclear"
                    }
                    a=try readSide(0);b=try readSide(1)
                } else {
                try VNImageRequestHandler(cgImage:image,options:[:]).perform([request])
                let hands=(request.results ?? []).compactMap{identify($0,Double(image.width)/Double(image.height))}.sorted{$0.0<$1.0}
                if hands.count==2 && hands[0].0<0.5 && hands[1].0>=0.5 {
                    a=hands[0].1;b=hands[1].1
                } else if request.results?.count==0 {a="absent";b="absent"}
                }
            } catch { }
        }
        samples.append(Sample(t:t,a:a,b:b,ms:(ProcessInfo.processInfo.systemUptime-start)*1000))
    }
}
FileHandle.standardOutput.write(try JSONEncoder().encode(Trace(hz:hz,samples:samples)))
