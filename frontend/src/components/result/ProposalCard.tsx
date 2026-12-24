import type { Proposal } from "@uchino-dx/api-contract";

const MAX_COMPARED_PRODUCTS = 3;

/** 提案1件の表示。対象業務、理由、何をすべきか、ITサービス、導入前の確認事項とメリット。 */
export function ProposalCard(props: { readonly proposal: Proposal }) {
  const { proposal } = props;
  const products = proposal.candidateProducts.slice(0, MAX_COMPARED_PRODUCTS);
  return (
    <article className="card">
      <h3 className="card__title">{proposal.summary}</h3>
      <dl className="card__rows">
        <div className="card__row">
          <dt>IT投資すべき業務</dt>
          <dd>{proposal.target.name.endsWith("業務") ? proposal.target.name : `${proposal.target.name}業務`}</dd>
        </div>
        <div className="card__row">
          <dt>理由</dt>
          <dd>{proposal.reason}</dd>
        </div>
        <div className="card__row">
          <dt>何をすべきか</dt>
          <dd>
            <p>{proposal.whatToDo}</p>
            {products.length > 0 ? (
              <div className="compare-box">
                <p className="compare-box__title">検討していただきたいITサービス</p>
                <ul className="compare-box__products">
                  {products.map((product) => (
                    <li key={product.productId}>
                      <a href={product.referenceUrl} target="_blank" rel="noreferrer">
                        {product.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </dd>
        </div>
        <div className="card__row">
          <dt>導入前に確認すること</dt>
          <dd>{proposal.implementationConfirmation}</dd>
        </div>
        <div className="card__row">
          <dt>メリット</dt>
          <dd>{proposal.benefit}</dd>
        </div>
      </dl>
    </article>
  );
}
