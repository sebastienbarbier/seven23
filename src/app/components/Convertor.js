import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

import {
  calculateQuickConversion,
  computeSavedConversions,
} from "../utils/convertor";
import { Amount } from "./currency/Amount";
import AutoCompleteSelectField from "./forms/AutoCompleteSelectField";
import LayoutFullWidth from "./layout/LayoutFullWidth";

import "./Convertor.scss";

export default function Convertor() {
  const selectedCurrencyId = useSelector((state) => state.account.currency);
  const allCurrencies = useSelector((state) => state.currencies || []);
  const defaultCurrency = useSelector((state) =>
    state.currencies.find(
      (c) =>
        c.id === (state.user.lastCurrencyUsed || state.account.currency)
    )
  );

  const [currency, setCurrency] = useState(defaultCurrency);
  const [value, setValue] = useState("");
  const [array, setArray] = useState(null);

  const [targetCurrency, setTargetCurrency] = useState(null);
  const [manualRate, setManualRate] = useState("");

  const rates = useSelector((state) =>
    state.changes && state.changes.chain[0]
      ? state.changes.chain[0].rates
      : null
  );
  const secondDegree = useSelector((state) =>
    state.changes && state.changes.chain[0]
      ? state.changes.chain[0].secondDegree
      : null
  );

  const currencies = useSelector((state) =>
    state.currencies.filter((item) => {
      if (state.account && state.account.currencies) {
        return state.account.currencies.indexOf(item.id) !== -1;
      }
      return item.id === state.account.currency;
    })
  );

  useEffect(() => {
    if (!currency && defaultCurrency) {
      setCurrency(defaultCurrency);
    }
  }, [defaultCurrency, currency]);

  useEffect(() => {
    setArray(
      computeSavedConversions(value, currency, currencies, rates, secondDegree)
    );
  }, [value, currency, currencies, rates, secondDegree]);

  const targetOptions = allCurrencies.filter(
    (item) => !currency || item.id !== currency.id
  );
  const quickResult = calculateQuickConversion(value, manualRate);

  return (
    <LayoutFullWidth>
      <Box className="convertor">
        <header>
          <form>
            <Container>
              <Stack
                direction="row"
                spacing={2}
                sx={{ marginTop: 0.5, marginBottom: 0 }}
              >
                <TextField
                  label="Amount to convert"
                  slotProps={{
                    htmlInput: { lang: "en", inputMode: "decimal" },
                  }}
                  onChange={(event) =>
                    setValue(event.target.value.replace(",", "."))
                  }
                  value={value}
                  disabled={!selectedCurrencyId}
                  fullWidth
                  autoFocus={true}
                  margin="normal"
                />
                <AutoCompleteSelectField
                  label="Currency"
                  value={currency}
                  values={currencies || []}
                  disabled={!selectedCurrencyId || !currencies}
                  onChange={(selected) => {
                    if (selected) {
                      setCurrency(selected);
                    }
                  }}
                  maxHeight={400}
                  margin="normal"
                />
              </Stack>
            </Container>
          </form>
        </header>

        <div className="content">
          <Container sx={{ py: 3 }}>
            {!value && (
              <Alert severity="info" sx={{ mb: 3 }}>
                Enter an amount above to convert using your saved exchange rates
                or simulate a quick manual rate below.
              </Alert>
            )}

            {value && array && array.length > 0 && (
              <Table sx={{ mb: 3 }}>
                <TableBody>
                  {array.map((conversion) => (
                    <TableRow key={conversion.currency.id}>
                      <TableCell align="right" style={{ width: "45%" }}>
                        <Amount
                          value={conversion.amount}
                          currency={conversion.currency}
                        />
                      </TableCell>
                      <TableCell style={{ width: "55%" }}>
                        <Typography variant="body1">
                          {conversion.currency.name}
                        </Typography>
                        {currency && (
                          <Typography variant="caption" color="text.secondary">
                            {`1 ${currency.code} = ${Number(conversion.rate).toFixed(4)} ${conversion.currency.code}`}
                          </Typography>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}

            {value && array && array.length === 0 && (
              <Alert
                severity="warning"
                sx={{ mb: 3 }}
                action={
                  <Button
                    component={Link}
                    to="/changes"
                    color="inherit"
                    size="small"
                  >
                    Go to Changes
                  </Button>
                }
              >
                No saved exchange rates found for this currency. Add a rate in
                Changes or use the quick simulator below.
              </Alert>
            )}

            <Divider sx={{ my: 2 }} />

            <Box sx={{ mt: 2 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
                Quick Manual Conversion
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Simulate a conversion instantly with a custom exchange rate
                (offline, without saving to history).
              </Typography>

              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={2}
                alignItems="center"
              >
                <AutoCompleteSelectField
                  label="Target currency"
                  value={targetCurrency}
                  values={targetOptions}
                  disabled={!selectedCurrencyId}
                  onChange={(selected) => {
                    if (selected) {
                      setTargetCurrency(selected);
                    }
                  }}
                  maxHeight={400}
                  margin="normal"
                />
                <TextField
                  label="Exchange rate (e.g. 0.20)"
                  slotProps={{
                    htmlInput: { lang: "en", inputMode: "decimal" },
                  }}
                  onChange={(event) =>
                    setManualRate(event.target.value.replace(",", "."))
                  }
                  value={manualRate}
                  disabled={!selectedCurrencyId}
                  fullWidth
                  margin="normal"
                />
              </Stack>

              {targetCurrency && quickResult !== null && (
                <Box
                  sx={{
                    mt: 2,
                    p: 2,
                    border: "1px solid var(--divider-color)",
                    borderRadius: 1,
                    textAlign: "center",
                  }}
                >
                  <Typography variant="caption" color="text.secondary">
                    Converted result
                  </Typography>
                  <Typography variant="h5" sx={{ mt: 0.5 }}>
                    <Amount value={quickResult} currency={targetCurrency} />
                  </Typography>
                  {currency && (
                    <Typography variant="caption" color="text.secondary">
                      {`Rate applied: 1 ${currency.code} = ${manualRate} ${targetCurrency.code}`}
                    </Typography>
                  )}
                </Box>
              )}
            </Box>
          </Container>
        </div>
      </Box>
    </LayoutFullWidth>
  );
}