export default function ChartPanel({
  title,
  subtitle,
  label = 'SAMPLE',
  action,
  className = '',
  children,
}) {
  return (
    <section className={`chart-panel${className ? ` ${className}` : ''}`}>
      <div className="chart-panel-heading">
        <div>
          <span className="eyebrow">{subtitle}</span>
          <h2>{title}</h2>
        </div>
        <div className="chart-panel-tools">
          <span className="sample-tag">{label}</span>
          {action}
        </div>
      </div>
      {children}
    </section>
  );
}
