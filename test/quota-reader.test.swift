@main
struct QuotaTests {
    static func main() {
        precondition(activeRow(badges: [15], rowEnds: [2, 13, 23, 35]) == 16..<23)
        precondition(activeRow(badges: [15], rowEnds: [13, 16, 26]) == 16..<16)
        precondition(activeRow(badges: [15, 29], rowEnds: [23, 35]) == nil)
        precondition(activeRow(badges: [15], rowEnds: [13]) == nil)
        precondition(activeRow(badges: [], rowEnds: [13, 23]) == nil)

        precondition(Slot(label: "Gemini 5 小时") == .fiveHour)
        precondition(Slot(label: "Gemini 每週") == .weekly)
        precondition(Slot(label: "Gemini weekly") == .weekly)
        precondition(Slot(label: "Claude/GPT 5 小时") == nil)
        precondition(remainingPercent("Gemini 5 小时", meterDescription: "Gemini 5 小时: 剩余 85%") == 85)
        precondition(remainingPercent("Gemini 每週", meterDescription: "Gemini 每週: 剩餘 93%") == 93)
        precondition(remainingPercent("Gemini weekly", meterDescription: "Gemini weekly: 7% used") == 93)
        precondition(remainingPercent("Gemini weekly", meterDescription: "Gemini weekly: 100% left") == 100)
        precondition(remainingPercent("Gemini 5 小时", meterDescription: "Gemini 5 小时: 已用 100%") == 0)
        precondition(remainingPercent("Gemini weekly", meterDescription: "Gemini weekly: Used up") == 0)
        precondition(remainingPercent("Gemini weekly", meterDescription: "Gemini weekly: 101% left") == nil)
        precondition(remainingPercent("Gemini weekly", meterDescription: "Claude/GPT weekly: 75% left") == nil)

        precondition(resetDuration("3h0m后重置") == "3h0m")
        precondition(resetDuration("6d16h 後重設") == "6d16h")
        precondition(resetDuration("Resets in 11m") == "11m")
        precondition(resetDuration("Resets in person@example.invalid") == nil)
        print("CC Switch quota parsing and account boundaries: OK")
    }
}
