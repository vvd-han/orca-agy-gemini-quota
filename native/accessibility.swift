import ApplicationServices

func attribute<T>(_ element: AXUIElement, _ name: String) -> T? {
    var value: CFTypeRef?
    guard AXUIElementCopyAttributeValue(element, name as CFString, &value) == .success else {
        return nil
    }
    return value as? T
}

func children(_ element: AXUIElement) -> [AXUIElement] {
    attribute(element, kAXChildrenAttribute) ?? []
}

func role(_ element: AXUIElement) -> String {
    attribute(element, kAXRoleAttribute) ?? ""
}

func staticText(_ element: AXUIElement) -> String? {
    let value: String? = attribute(element, kAXValueAttribute) ?? attribute(element, kAXTitleAttribute)
    return value?.trimmingCharacters(in: .whitespacesAndNewlines)
}
