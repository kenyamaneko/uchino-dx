import type { DiagnoseResponse } from "@uchino-dx/api-contract";
import { REPORT_PAGE_NUMBERS } from "../../constants/report";
import { getProposalTargetId, groupProposals, listNoProposalReasonMessages } from "../../domain/report";
import { AppHeader } from "../AppHeader";
import { StatusMessage } from "../common/StatusMessage";
import { PageFooter } from "./PageFooter";
import { ProposalCard } from "./ProposalCard";

const EXCLUDED_CANDIDATES_OR_IDEAS_MESSAGE =
  "確認できなかった一部の「比較する製品」と「導入後に広げられる使い方」は、表示していません。";
const NO_PROPOSALS_MESSAGE = "今回の回答では、提案の対象になる業務はありませんでした。";

/** 診断結果の1ページ目。攻めの投資と守りの投資。 */
export function ProposalPage(props: { readonly response: DiagnoseResponse; readonly businessName: string }) {
  const { offenseInvestment, defenseInvestment } = groupProposals(props.response.proposals);
  const { utilizationIdeas } = props.response;
  return (
    <section className="report-page" aria-label="攻めの投資、守りの投資">
      <AppHeader variant="report" />
      <div className="report-page__body">
        {props.response.hasExcludedCandidatesOrIdeas ? (
          <StatusMessage>{EXCLUDED_CANDIDATES_OR_IDEAS_MESSAGE}</StatusMessage>
        ) : null}
        {props.response.proposals.length === 0 ? (
          <>
            <p className="lead">{NO_PROPOSALS_MESSAGE}</p>
            <ul className="description no-proposal-reasons">
              {listNoProposalReasonMessages(props.response.noProposalReasons).map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <p className="lead">貴社がやるべきDXは</p>
            <ul className="summary-list">
              {props.response.proposals.map((proposal) => (
                <li key={getProposalTargetId(proposal.target)}>{`「${proposal.summary}」`}</li>
              ))}
            </ul>
            <p className="lead">です！</p>
          </>
        )}
        {offenseInvestment.length > 0 ? (
          <section>
            <h2 className="report-heading">攻めの投資</h2>
            {offenseInvestment.map((proposal) => (
              <ProposalCard key={getProposalTargetId(proposal.target)} proposal={proposal} />
            ))}
          </section>
        ) : null}
        {defenseInvestment.length > 0 ? (
          <section>
            <h2 className="report-heading">守りの投資</h2>
            {defenseInvestment.map((proposal) => (
              <ProposalCard key={getProposalTargetId(proposal.target)} proposal={proposal} />
            ))}
          </section>
        ) : null}
        {utilizationIdeas.length > 0 ? (
          <section>
            <h2 className="report-heading">導入後に広げられる使い方</h2>
            <ul className="idea-list">
              {utilizationIdeas.map((idea) => (
                <li key={`${idea.productId}-${idea.processId}`} className="card">
                  <p className="idea-list__title">{`${idea.productName}を${idea.processName}にも使う`}</p>
                  <p>{idea.idea}</p>
                  {idea.confirmations.length > 0 ? (
                    <ul className="idea-list__confirmations">
                      {idea.confirmations.map((confirmation) => (
                        <li key={confirmation}>{confirmation}</li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
      <PageFooter businessName={props.businessName} pageNumber={REPORT_PAGE_NUMBERS.proposal} />
    </section>
  );
}
