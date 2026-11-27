import AppKit
import ApplicationServices

func findAntigravitySection(in windows: [AXUIElement]) -> AXUIElement? {
    var stack = Array(windows.reversed())
    var visited = 0
    while let element = stack.popLast(), visited < 2_000 {
        visited += 1
        if role(element) == kAXGroupRole, attribute(element, kAXTitleAttribute) == "Antigravity" {
            return element
        }
        stack.append(contentsOf: children(element).reversed())
    }
    return nil
}

func readSection(_ section: AXUIElement) -> Snapshot {
    let items = children(section)
    let roles = items.map(role)
    let badges = items.indices.filter { i in
        roles[i] == kAXStaticTextRole && activeBadges.contains(staticText(items[i]) ?? "")
    }
    // In WKWebView the account div is flattened, but its final more-actions button is always exposed as a popup.
    let rowEnds = items.indices.filter { roles[$0] == kAXPopUpButtonRole }
    let unavailable = Snapshot(status: .noActiveQuota)
    guard !roles.contains(""), let row = activeRow(badges: badges, rowEnds: rowEnds) else {
        return unavailable
    }

    var quotas: [Slot: QuotaWindow] = [:]
    var seen: Set<Slot> = []
    for i in row where roles[i] == kAXGroupRole {
        let group = children(items[i])
        guard let first = group.first, role(first) == kAXStaticTextRole,
              let label = staticText(first), let slot = Slot(label: label) else { continue }
        guard seen.insert(slot).inserted else { return unavailable }
        guard let meter = group.firstIndex(where: { role($0) == kAXLevelIndicatorRole }),
              let description: String = attribute(group[meter], kAXDescriptionAttribute),
              let remaining = remainingPercent(label, meterDescription: description) else { continue }

        let reset = group.dropFirst(meter + 1).lazy.compactMap { element -> String? in
            guard role(element) == kAXStaticTextRole, let text = staticText(element) else { return nil }
            return resetDuration(text)
        }.first
        quotas[slot] = QuotaWindow(remainingPercent: remaining, resetIn: reset)
    }

    guard !quotas.isEmpty, let badge = badges.first, activeBadges.contains(staticText(items[badge]) ?? "") else {
        return unavailable
    }
    return Snapshot(status: .ready, fiveHour: quotas[.fiveHour], weekly: quotas[.weekly])
}

func readCCSwitch() -> Snapshot {
    guard let application = NSRunningApplication.runningApplications(withBundleIdentifier: "com.ccswitch.desktop").first else {
        return Snapshot(status: .notRunning)
    }
    guard AXIsProcessTrusted() else { return Snapshot(status: .noAccess) }
    let app = AXUIElementCreateApplication(application.processIdentifier)
    AXUIElementSetMessagingTimeout(app, 0.5)
    let windows: [AXUIElement] = attribute(app, kAXWindowsAttribute) ?? []
    guard let section = findAntigravitySection(in: windows) else {
        return Snapshot(status: .noQuotaView)
    }
    return readSection(section)
}

if let data = try? JSONEncoder().encode(readCCSwitch()) {
    print(String(decoding: data, as: UTF8.self))
}
