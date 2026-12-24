import type { DiagnoseResponse } from "@uchino-dx/api-contract";
import { APP_TITLE } from "../../constants/labels";
import { getProposalTargetId, groupProposals, listNoProposalReasonMessages } from "../../domain/report";
import { StatusMessage } from "../common/StatusMessage";
import { ProposalCard } from "./ProposalCard";

const EXCLUDED_CANDIDATES_OR_IDEAS_MESSAGE =
  "確認できなかった一部の「検討していただきたいITサービス」と「一歩先のIT活用アイディア」は、表示していません。";
const NO_PROPOSALS_MESSAGE = "今回の回答では、提案の対象になる業務はありませんでした。";

/** 診断結果の要約と、攻め・守りの投資の提案、活用アイディアを表示する。 */
export function ProposalPage(props: { readonly response: DiagnoseResponse }) {
  const { offenseInvestment, defenseInvestment } = groupProposals(props.response.proposals);
  const { utilizationIdeas } = props.response;
  return (
    <section className="report-page" aria-label="攻めの投資、守りの投資">
      <div className="report-page__body">
        <div className="report-conversation report-conversation--question">
          <div className="report-question">{APP_TITLE}</div>
          <span className="report-conversation__speaker" aria-hidden="true">
            🤔
          </span>
        </div>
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
          <div className="report-conversation report-conversation--answer">
            <span className="report-conversation__speaker" aria-hidden="true">
              🤓
            </span>
            <div className="diagnosis-summary">
              <div>貴社がやるべきDXは</div>
              {props.response.proposals.map((proposal, index) => (
                <div key={getProposalTargetId(proposal.target)}>
                  <span className="summary-key">{proposal.summary}</span>こと
                  {index === props.response.proposals.length - 1 ? "です！" : ""}
                </div>
              ))}
            </div>
          </div>
        )}
        {offenseInvestment.length > 0 ? (
          <section>
            <h2 className="report-heading">
              <span className="section-icon" aria-hidden="true">
                ⚔️
              </span>
              攻めの投資
            </h2>
            {offenseInvestment.map((proposal) => (
              <ProposalCard key={getProposalTargetId(proposal.target)} proposal={proposal} />
            ))}
          </section>
        ) : null}
        {defenseInvestment.length > 0 ? (
          <section>
            <h2 className="report-heading">
              <span className="section-icon" aria-hidden="true">
                🛡️
              </span>
              守りの投資
            </h2>
            {defenseInvestment.map((proposal) => (
              <ProposalCard key={getProposalTargetId(proposal.target)} proposal={proposal} />
            ))}
          </section>
        ) : null}
        {utilizationIdeas.length > 0 ? (
          <section>
            <h2 className="report-heading">
              <span className="section-icon" aria-hidden="true">
                💡
              </span>
              一歩先のIT活用アイディア
            </h2>
            <ul className="idea-list">
              {utilizationIdeas.map((idea) => (
                <li key={`${idea.productId}-${idea.processId}`} className="card">
                  <h3 className="card__title">{`${idea.productName}を${idea.processName}にも使う`}</h3>
                  <dl className="card__rows">
                    <div className="card__row">
                      <dt>アイディア</dt>
                      <dd>{idea.idea}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </section>
  );
}
