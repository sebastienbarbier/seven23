import "./ImportAccount.scss";

import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import Dropzone from "react-dropzone";

import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormGroup from "@mui/material/FormGroup";

import LinearProgress from "@mui/material/LinearProgress";

import CloudDownload from "@mui/icons-material/CloudDownload";

import AccountsActions from "../../../actions/AccountsActions";
import AppActions from "../../../actions/AppActions";

const styles = {
  dropzone: {
    height: "100%",
  },
};

export default function ImportAccount(props) {
  const dispatch = useDispatch();
  const [isImporting, setIsImporting] = useState(false);
  const isLogged = useSelector((state) => state.server.isLogged);
  const [isLocal, setIsLocal] = useState(!isLogged || false);

  const _import = (acceptedFiles) => {
    acceptedFiles.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (file.size > 2 * 1024 * 1024) {
          dispatch(AppActions.snackbar("That backup is too large."));
          return;
        }
        let json;
        try {
          json = JSON.parse(reader.result);
        } catch {
          dispatch(
            AppActions.snackbar("That file is not a valid Seven23 backup.")
          );
          return;
        }
        if (!json || typeof json !== "object" || Array.isArray(json)) {
          dispatch(
            AppActions.snackbar("That file is not a valid Seven23 backup.")
          );
          return;
        }
        setIsImporting(true);
        if (props.onImport) {
          props.onImport();
        }
        dispatch(AccountsActions.import(json, isLocal))
          .then(() => {
            dispatch(AccountsActions.refreshAccount());
            setIsImporting(false);
          })
          .catch((exception) => {
            if (props.onImport) {
              props.onImport(false);
            }
            setIsImporting(false);
            dispatch(AppActions.snackbar(`${exception}`));
          });
      };
      reader.onabort = () => console.log("file reading was aborted");
      reader.onerror = () => console.log("file reading has failed");

      reader.readAsText(file);
    });
  };

  return (
    <div style={{ display: "flex", width: "100%" }}>
      {isImporting ? (
        <div style={{ marginTop: 10, flexGrow: 1 }}>
          <LinearProgress />
        </div>
      ) : (
        <div
          style={{
            display: "flex",
            alignItems: "stretch",
            flexDirection: isLogged ? "column" : "row",
            alignContent: "stretch",
            padding: 20,
            flex: "100%",
          }}
        >
          {isLogged && (
            <FormGroup style={{ paddingBottom: 20 }}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={Boolean(isLocal || !isLogged)}
                    disabled={Boolean(!isLogged)}
                    onChange={() => setIsLocal(!isLocal)}
                    value="isLocal"
                    color="primary"
                  />
                }
                label="Only save on device"
              />
            </FormGroup>
          )}
          <Dropzone
            accept={{
              "application/json": [".json"],
            }}
            onDrop={(acceptedFiles) => _import(acceptedFiles)}
          >
            {({ getRootProps, getInputProps }) => (
              <section style={styles.dropzone} className="dropzone">
                <div {...getRootProps()}>
                  <input {...getInputProps()} />
                  <p>
                    <CloudDownload
                      style={{ marginRight: 12, position: "relative", top: 6 }}
                    />{" "}
                    Drag &apos;n&apos; drop some files here, or click to select
                    files
                  </p>
                  <em>(Only *.json files will be accepted)</em>
                </div>
              </section>
            )}
          </Dropzone>
        </div>
      )}
    </div>
  );
}
