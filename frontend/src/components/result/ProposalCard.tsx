import type { Proposal } from "@uchino-dx/api-contract";

const MAX_COMPARED_PRODUCTS = 3;

/** 提案1件の表示。何をすべきか、理由、メリットと、比較する製品。 */
export function ProposalCard(props: { readonly proposal: Proposal }) {
  const { proposal } = props;
  const products = proposal.candidateProducts.slice(0, MAX_COMPARED_PRODUCTS);
  return (
    <article className="card">
      <h3 className="card__title">{proposal.target.name}</h3>
      <dl className="card__rows">
        <div className="card__row">
          <dt>何をすべきか</dt>
          <dd>
            <p>{proposal.whatToDo}</p>
            {products.length > 0 ? (
              <div className="compare-box">
                <p className="compare-box__title">比較する製品</p>
                <ul className="compare-box__products">
                  {products.map((product) => (
                    <li key={product.productId}>
                      <a href={product.referenceUrl} target="_blank" rel="noreferrer">
                        {product.name}
                      </a>
                    </li>
                  ))}
                </ul>
                <p className="compare-box__note">{proposal.productConfirmation}</p>
              </div>
            ) : null}
          </dd>
        </div>
        <div className="card__row">
          <dt>実装方法</dt>
          <dd>{proposal.implementationMethod}</dd>
        </div>
        <div className="card__row">
          <dt>理由</dt>
          <dd>{proposal.reason}</dd>
        </div>
        <div className="card__row">
          <dt>メリット</dt>
          <dd>{proposal.benefit}</dd>
        </div>
      </dl>
    </article>
  );
}
