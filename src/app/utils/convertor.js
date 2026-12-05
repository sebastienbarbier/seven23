export function parseNumericInput(rawValue) {
    if (rawValue === null || rawValue === undefined || rawValue === "") {
        return null;
    }
    const normalized = String(rawValue).trim().replace(",", ".");
    const parsed = Number.parseFloat(normalized);
    if (Number.isNaN(parsed) || parsed < 0) {
        return null;
    }
    return parsed;
}

export function calculateQuickConversion(amountInput, rateInput) {
    const amount = parseNumericInput(amountInput);
    const rate = parseNumericInput(rateInput);
    if (amount === null || rate === null || rate <= 0) {
        return null;
    }
    return amount * rate;
}

export function computeSavedConversions(
    amountInput,
    sourceCurrency,
    currencies,
    rates,
    secondDegree
) {
    const amount = parseNumericInput(amountInput);
    if (amount === null || !sourceCurrency || !currencies) {
        return null;
    }

    const exchangedValues = [];
    currencies
        .filter((item) => item.id !== sourceCurrency.id)
        .forEach((target) => {
            const directRate =
                rates && rates[sourceCurrency.id]
                    ? rates[sourceCurrency.id][target.id]
                    : null;
            const indirectRate =
                secondDegree && secondDegree[sourceCurrency.id]
                    ? secondDegree[sourceCurrency.id][target.id]
                    : null;
            const appliedRate = directRate || indirectRate;

            if (appliedRate) {
                exchangedValues.push({
                    amount: appliedRate * amount,
                    rate: appliedRate,
                    currency: target,
                });
            }
        });

    exchangedValues.sort((a, b) => {
        return a.currency.name > b.currency.name ? 1 : -1;
    });

    return exchangedValues;
}