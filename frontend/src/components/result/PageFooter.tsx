/** 診断結果の各ページの末尾。診断したビジネスの名前とページ番号。 */
export function PageFooter(props: { readonly businessName: string; readonly pageNumber: number }) {
  return (
    <footer className="report-page__footer">
      <span>{`${props.businessName}の診断結果`}</span>
      <span>{`${props.pageNumber}ページ目`}</span>
    </footer>
  );
}
