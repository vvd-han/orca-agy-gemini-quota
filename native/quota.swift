import Foundation

struct QuotaWindow: Encodable, Equatable {
    let remainingPercent: Int
    let resetIn: String?
}

struct Snapshot: Encodable {
    enum Status: String, Encodable {
        case ready
        case notRunning = "not-running"
        case noAccess = "no-access"
        case noQuotaView = "no-quota-view"
        case noActiveQuota = "no-active-quota"
    }

    let status: Status
    var fiveHour: QuotaWindow? = nil
    var weekly: QuotaWindow? = nil
}

enum Slot: Hashable {
    case fiveHour, weekly

    init?(label: String) {
        switch label {
        case "Gemini 5 小时", "Gemini 5 小時", "Gemini 5-hour": self = .fiveHour
        case "Gemini 每周", "Gemini 每週", "Gemini weekly": self = .weekly
        default: return nil
        }
    }
}

let activeBadges: Set<String> = ["agy 在用", "agy 使用中", "In use by agy"]

func activeRow(badges: [Int], rowEnds: [Int]) -> Range<Int>? {
    guard badges.count == 1, let badge = badges.first,
          let end = rowEnds.first(where: { $0 > badge }) else { return nil }
    return (badge + 1)..<end
}

private func percentage(_ raw: Substring) -> Int? {
    let value = raw.trimmingCharacters(in: .whitespacesAndNewlines)
    guard value.range(of: #"^[0-9]{1,3}%$"#, options: .regularExpression) != nil,
          let number = Int(value.dropLast()), (0...100).contains(number) else { return nil }
    return number
}

func remainingPercent(_ label: String, meterDescription: String) -> Int? {
    let prefix = "\(label): "
    guard meterDescription.hasPrefix(prefix) else { return nil }
    let value = meterDescription.dropFirst(prefix.count)
    if value == "已用完" || value == "Used up" { return 0 }
    for key in ["剩余 ", "剩餘 "] where value.hasPrefix(key) {
        return percentage(value.dropFirst(key.count))
    }
    if value.hasPrefix("已用 ") { return percentage(value.dropFirst(3)).map { 100 - $0 } }
    if value.hasSuffix(" left") { return percentage(value.dropLast(5)) }
    if value.hasSuffix(" used") { return percentage(value.dropLast(5)).map { 100 - $0 } }
    return nil
}

func resetDuration(_ value: String) -> String? {
    let duration: Substring
    if value.hasPrefix("Resets in ") {
        duration = value.dropFirst("Resets in ".count)
    } else if let suffix = ["后重置", "後重設"].first(where: { value.hasSuffix($0) }) {
        duration = value.dropLast(suffix.count)
    } else {
        return nil
    }
    let text = duration.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !text.isEmpty, text.count <= 12,
          text.range(of: #"^(?:[0-9]{1,3}d)?(?:[0-9]{1,3}h)?(?:[0-9]{1,3}m)?$"#,
                     options: .regularExpression) != nil else { return nil }
    return text
}
