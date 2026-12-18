import { escapeHtml } from "./escapeHtml";

function amountWithCurrencyToString(value, currency, digits = 2) {
  let string;

  // Define decimal rules based on actual value
  if (value != 0) {
    if (Math.abs(value) < 0.01) {
      digits = 3;
    } else if (Math.abs(value) < 0.1) {
      digits = 2;
    }
  }

  // Generate number based on JS .toLocaleString method
  string = value.toLocaleString(
    undefined, // use a string like 'en-US' to override browser locale
    { minimumFractionDigits: digits, maximumFractionDigits: digits }
  );

  // Add currency sign before of after
  if (currency.after_amount) {
    string = `${string} ${escapeHtml(currency.sign)}`;
  } else {
    string = `${escapeHtml(currency.sign)} ${string}`;
  }

  return string;
}

export { amountWithCurrencyToString };
