import {
    calculateQuickConversion,
    computeSavedConversions,
    parseNumericInput,
} from "./convertor";

describe("convertor utils", () => {
    test("parseNumericInput handles dot, comma and invalid inputs", () => {
        expect(parseNumericInput("100.5")).toBe(100.5);
        expect(parseNumericInput("100,25")).toBe(100.25);
        expect(parseNumericInput("")).toBeNull();
        expect(parseNumericInput("abc")).toBeNull();
        expect(parseNumericInput("-10")).toBeNull();
    });

    test("calculateQuickConversion multiplies valid amount and manual rate", () => {
        expect(calculateQuickConversion("100", "0.2")).toBeCloseTo(20);
        expect(calculateQuickConversion("50,5", "5")).toBeCloseTo(252.5);
        expect(calculateQuickConversion("", "5")).toBeNull();
        expect(calculateQuickConversion("100", "0")).toBeNull();
    });

    test("computeSavedConversions uses direct and secondDegree rates", () => {
        const brl = { id: 1, name: "Brazilian real" };
        const usd = { id: 2, name: "United States dollar" };
        const eur = { id: 3, name: "Euro" };
        const rates = { 1: { 2: 0.2 } };
        const secondDegree = { 1: { 3: 0.18 } };

        const result = computeSavedConversions(
            "100",
            brl,
            [brl, usd, eur],
            rates,
            secondDegree
        );

        expect(result).toHaveLength(2);
        expect(result[0].currency.name).toBe("Euro");
        expect(result[0].amount).toBeCloseTo(18);
        expect(result[1].currency.name).toBe("United States dollar");
        expect(result[1].amount).toBeCloseTo(20);
        expect(computeSavedConversions("", brl, [brl, usd], rates, null)).toBeNull();
    });
});