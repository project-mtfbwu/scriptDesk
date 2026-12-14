import Foundation
import PDFKit
let data = FileHandle.standardInput.readDataToEndOfFile()
guard data.count <= 3500000, let document = PDFDocument(data:data),
      !document.isLocked, document.allowsCopying, document.pageCount <= 100 else { exit(1) }
for index in 0..<document.pageCount {
    if let text = document.page(at:index)?.string {
        print("[Page \(index+1)]", text)
    }
}
