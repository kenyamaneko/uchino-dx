import { Rating } from "../result/Rating";
import { SystemizationScore } from "../result/SystemizationScore";

/** 金属加工会社を想定した、診断結果の抜粋。 */
export function HomeResultExample() {
  return (
    <div className="home-examples__grid">
      <figure className="home-example">
        <div className="home-example__paper">
          <div className="home-example__header">
            DX診断結果<span>金属加工</span>
          </div>
          <div className="home-example__body">
            <div className="home-example__summary">
              <strong>貴社がやるべきDXは</strong>
              <div>検査記録をデジタル化すること</div>
              <div>請求・入金確認を効率化することです！</div>
            </div>
            <div className="home-example__proposal">
              <p className="home-example__label">⚔️ 攻めの投資</p>
              <strong>検査記録をデジタル化する</strong>
              <p>IT投資すべき業務　寸法・外観を検査する業務</p>
              <p>検査結果を管理できるシステムを導入する</p>
              <p>検討していただきたいITサービス　i-Reporter</p>
            </div>
            <div className="home-example__proposal">
              <p className="home-example__label">🛡️ 守りの投資</p>
              <strong>請求・入金確認を効率化する</strong>
              <p>請求書を作成し、入金を確認できるシステムを導入する</p>
            </div>
          </div>
        </div>
        <figcaption>IT投資の提案</figcaption>
      </figure>
      <figure className="home-example">
        <div className="home-example__paper">
          <div className="home-example__header">
            DX診断結果<span>金属加工</span>
          </div>
          <div className="home-example__body">
            <h3>⚙️ 事業部門のシステム化状況</h3>
            <table className="home-example__table">
              <thead>
                <tr>
                  <th scope="col">プロセス</th>
                  <th scope="col">自社の強み</th>
                  <th scope="col">システム化状況</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">材料手配</th>
                  <td>—</td>
                  <td>
                    <SystemizationScore score={0} />
                  </td>
                </tr>
                <tr>
                  <th scope="row">切削加工</th>
                  <td>
                    <Rating kind="strength" value={1} />
                  </td>
                  <td>
                    <SystemizationScore score={48} />
                  </td>
                </tr>
                <tr className="is-target">
                  <th scope="row">
                    寸法・外観検査<span className="visually-hidden">（提案の対象）</span>
                  </th>
                  <td>
                    <Rating kind="strength" value={3} />
                  </td>
                  <td>
                    <SystemizationScore score={32} />
                  </td>
                </tr>
                <tr>
                  <th scope="row">梱包・出荷</th>
                  <td>—</td>
                  <td>
                    <SystemizationScore score={24} />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <figcaption>事業部門の分析</figcaption>
      </figure>
      <figure className="home-example">
        <div className="home-example__paper">
          <div className="home-example__header">
            DX診断結果<span>金属加工</span>
          </div>
          <div className="home-example__body">
            <h3>📋 間接部門のシステム化状況</h3>
            <table className="home-example__table">
              <thead>
                <tr>
                  <th scope="col">業務</th>
                  <th scope="col">困りごと</th>
                  <th scope="col">システム化状況</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">勤怠管理</th>
                  <td>
                    <Rating kind="issue" value={1} />
                  </td>
                  <td>
                    <SystemizationScore score={60} />
                  </td>
                </tr>
                <tr className="is-target">
                  <th scope="row">
                    請求・入金確認<span className="visually-hidden">（提案の対象）</span>
                  </th>
                  <td>
                    <Rating kind="issue" value={3} />
                  </td>
                  <td>
                    <SystemizationScore score={16} />
                  </td>
                </tr>
                <tr>
                  <th scope="row">給与計算</th>
                  <td>
                    <Rating kind="issue" value={2} />
                  </td>
                  <td>
                    <SystemizationScore score={100} />
                  </td>
                </tr>
                <tr>
                  <th scope="row">記帳・経理</th>
                  <td>—</td>
                  <td>
                    <SystemizationScore score={72} />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <figcaption>間接部門の分析</figcaption>
      </figure>
    </div>
  );
}
