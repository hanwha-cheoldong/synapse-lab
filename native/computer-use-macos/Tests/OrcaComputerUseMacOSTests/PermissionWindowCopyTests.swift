import XCTest
@testable import OrcaComputerUseMacOSCore

final class PermissionWindowCopyTests: XCTestCase {
    private func allStrings(_ copy: PermissionWindowCopy) -> [String] {
        [
            copy.windowTitle,
            copy.checkingTitle,
            copy.readyTitle,
            copy.enableTitle,
            copy.checkingSubtitle,
            copy.readySubtitle,
            copy.permissionSubtitle,
            copy.accessibilityTitle,
            copy.accessibilityDetail,
            copy.screenshotsTitle,
            copy.screenshotsDetail,
            copy.screenRecordingDescription,
            copy.allowButton,
            copy.doneButton,
            copy.dragWindowTitle,
            copy.dragAccessibilityInstruction,
            copy.dragScreenshotsInstruction,
            copy.closeButtonDescription
        ]
    }

    func testAllSupportedLocalesExcludeOrca() {
        for locale in [nil, "en", "en-US", "zh", "zh-CN", "zh-Hans", "ko", "ko-KR", "ko_KR"] {
            let copy = PermissionWindowCopy(localeIdentifier: locale)
            for value in allStrings(copy) {
                XCTAssertFalse(
                    value.localizedCaseInsensitiveContains("orca"),
                    "locale \(locale ?? "<nil>") must not contain Orca: \(value)"
                )
            }
        }
    }

    func testKoreanLocalesReturnKoreanCopyInsteadOfEnglishFallback() {
        let english = PermissionWindowCopy(localeIdentifier: "en")
        for locale in ["ko", "ko-KR", "ko_KR"] {
            let korean = PermissionWindowCopy(localeIdentifier: locale)
            XCTAssertNotEqual(korean, english)
            XCTAssertEqual(korean.windowTitle, "Synapse Lab Computer Use 사용 설정")
            XCTAssertEqual(
                korean.permissionSubtitle,
                "요청할 때 Synapse Lab이 앱을 사용할 수 있도록 권한을 허용해 주세요."
            )
            XCTAssertEqual(korean.accessibilityTitle, "손쉬운 사용")
            XCTAssertEqual(korean.screenRecordingDescription, "화면 기록")
            XCTAssertEqual(korean.allowButton, "허용")
            XCTAssertEqual(korean.doneButton, "완료")
            XCTAssertEqual(korean.closeButtonDescription, "닫기")
        }
    }
}
