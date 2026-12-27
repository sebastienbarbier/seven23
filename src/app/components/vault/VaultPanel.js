import Card from "@mui/material/Card";
import { useSelector } from "react-redux";

import ModalLayoutComponent from "../layout/ModalLayoutComponent";

import "../layout/ModalComponent.scss";
import "./VaultPanel.scss";

/**
 * Side panel for the vault steps, with the same card, header, and footer as
 * sign-in and the settings forms. It has no close action: the vault has to be
 * open before synced data can be read.
 */
export default function VaultPanel({ title, content, footer, isLoading }) {
  const hasAccount = useSelector(
    (state) => state.accounts.remote.length + state.accounts.local.length >= 1
  );

  return (
    <div
      className={`modalContent open vaultPanel ${hasAccount ? "" : "launcher"}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="vault-panel-title"
      id="cy_vault_panel"
    >
      <Card square className="modalContentCard">
        <ModalLayoutComponent
          showHeader
          title={title}
          titleId="vault-panel-title"
          isLoading={isLoading}
          content={content}
          footer={footer}
        />
      </Card>
    </div>
  );
}
