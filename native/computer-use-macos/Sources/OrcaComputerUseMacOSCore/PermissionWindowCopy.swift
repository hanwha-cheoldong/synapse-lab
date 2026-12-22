import Foundation

public struct PermissionWindowCopy: Equatable, Sendable {
    public let windowTitle: String
    public let checkingTitle: String
    public let readyTitle: String
    public let enableTitle: String
    public let checkingSubtitle: String
    public let readySubtitle: String
    public let permissionSubtitle: String
    public let accessibilityTitle: String
    public let accessibilityDetail: String
    public let screenshotsTitle: String
    public let screenshotsDetail: String
    public let screenRecordingDescription: String
    public let allowButton: String
    public let doneButton: String
    public let dragWindowTitle: String
    public let dragAccessibilityInstruction: String
    public let dragScreenshotsInstruction: String
    public let closeButtonDescription: String

    public init(localeIdentifier: String?) {
        let normalized = (localeIdentifier ?? "")
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .lowercased()
            .replacingOccurrences(of: "_", with: "-")
        if normalized == "zh" || normalized.hasPrefix("zh-cn") || normalized.hasPrefix("zh-hans") {
            self = Self.chinese
        } else if normalized == "ko" || normalized.hasPrefix("ko-") {
            self = Self.korean
        } else {
            self = Self.english
        }
    }

    private static let korean = PermissionWindowCopy(
        windowTitle: "Synapse Lab Computer Use 사용 설정",
        checkingTitle: "Computer Use 권한 확인 중",
        readyTitle: "Computer Use 준비 완료",
        enableTitle: "Synapse Lab Computer Use 사용 설정",
        checkingSubtitle: "손쉬운 사용과 스크린샷 권한을 확인하고 있습니다.",
        readySubtitle: "요청하면 Synapse Lab이 이 Mac의 앱을 사용할 수 있습니다.",
        permissionSubtitle: "요청할 때 Synapse Lab이 앱을 사용할 수 있도록 권한을 허용해 주세요.",
        accessibilityTitle: "손쉬운 사용",
        accessibilityDetail: "앱 화면을 읽고 조작합니다",
        screenshotsTitle: "스크린샷",
        screenshotsDetail: "창을 캡처해 화면 상태를 확인합니다",
        screenRecordingDescription: "화면 기록",
        allowButton: "허용",
        doneButton: "완료",
        dragWindowTitle: "Synapse Lab Computer Use 끌어다 놓기",
        dragAccessibilityInstruction: "손쉬운 사용을 허용하려면 Synapse Lab Computer Use를 위 목록으로 끌어다 놓으세요.",
        dragScreenshotsInstruction: "화면 기록을 허용하려면 Synapse Lab Computer Use를 위 목록으로 끌어다 놓으세요.",
        closeButtonDescription: "닫기"
    )

    private static let english = PermissionWindowCopy(
        windowTitle: "Enable Synapse Lab Computer Use",
        checkingTitle: "Checking Computer Use",
        readyTitle: "Computer Use is Ready",
        enableTitle: "Enable Synapse Lab Computer Use",
        checkingSubtitle: "Checking Accessibility and Screenshots.",
        readySubtitle: "Synapse Lab can use local apps when you ask.",
        permissionSubtitle: "Grant permissions so Synapse Lab can use apps when you ask.",
        accessibilityTitle: "Accessibility",
        accessibilityDetail: "Read and control app interfaces",
        screenshotsTitle: "Screenshots",
        screenshotsDetail: "Capture windows for visual state",
        screenRecordingDescription: "Screen Recording",
        allowButton: "Allow",
        doneButton: "Done",
        dragWindowTitle: "Drag Synapse Lab Computer Use",
        dragAccessibilityInstruction: "Drag Synapse Lab Computer Use into the list above to allow Accessibility.",
        dragScreenshotsInstruction: "Drag Synapse Lab Computer Use into the list above to allow Screenshots.",
        closeButtonDescription: "Close"
    )

    private static let chinese = PermissionWindowCopy(
        windowTitle: "启用 Synapse Lab 计算机使用功能",
        checkingTitle: "正在检查计算机使用权限",
        readyTitle: "计算机使用功能已就绪",
        enableTitle: "启用 Synapse Lab 计算机使用功能",
        checkingSubtitle: "正在检查辅助功能和屏幕截图权限",
        readySubtitle: "当你提出要求时，Synapse Lab 可以使用本地应用",
        permissionSubtitle: "授予权限，以便 Synapse Lab 在你提出要求时使用应用",
        accessibilityTitle: "辅助功能",
        accessibilityDetail: "读取并控制应用界面",
        screenshotsTitle: "屏幕截图",
        screenshotsDetail: "捕获窗口以识别视觉状态",
        screenRecordingDescription: "屏幕录制",
        allowButton: "允许",
        doneButton: "完成",
        dragWindowTitle: "拖入 Synapse Lab Computer Use",
        dragAccessibilityInstruction: "将 Synapse Lab Computer Use 拖入上方列表以允许辅助功能",
        dragScreenshotsInstruction: "将 Synapse Lab Computer Use 拖入上方列表以允许屏幕截图",
        closeButtonDescription: "关闭"
    )

    private init(
        windowTitle: String,
        checkingTitle: String,
        readyTitle: String,
        enableTitle: String,
        checkingSubtitle: String,
        readySubtitle: String,
        permissionSubtitle: String,
        accessibilityTitle: String,
        accessibilityDetail: String,
        screenshotsTitle: String,
        screenshotsDetail: String,
        screenRecordingDescription: String,
        allowButton: String,
        doneButton: String,
        dragWindowTitle: String,
        dragAccessibilityInstruction: String,
        dragScreenshotsInstruction: String,
        closeButtonDescription: String
    ) {
        self.windowTitle = windowTitle
        self.checkingTitle = checkingTitle
        self.readyTitle = readyTitle
        self.enableTitle = enableTitle
        self.checkingSubtitle = checkingSubtitle
        self.readySubtitle = readySubtitle
        self.permissionSubtitle = permissionSubtitle
        self.accessibilityTitle = accessibilityTitle
        self.accessibilityDetail = accessibilityDetail
        self.screenshotsTitle = screenshotsTitle
        self.screenshotsDetail = screenshotsDetail
        self.screenRecordingDescription = screenRecordingDescription
        self.allowButton = allowButton
        self.doneButton = doneButton
        self.dragWindowTitle = dragWindowTitle
        self.dragAccessibilityInstruction = dragAccessibilityInstruction
        self.dragScreenshotsInstruction = dragScreenshotsInstruction
        self.closeButtonDescription = closeButtonDescription
    }
}
