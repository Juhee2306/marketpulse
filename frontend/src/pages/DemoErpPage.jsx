import { useEffect, useState } from 'react';
import { BadgeIndianRupee, Download, MonitorPlay, PackageSearch, RotateCcw, Send, ShieldAlert, Store } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { listCompanies } from '../api/companies.js';
import { recordActivity } from '../api/activities.js';

const PAGES = {
  home: { title: 'Welcome to JewelOS', event: 'HOMEPAGE_VISIT', path: '/demo-erp/home' },
  product: { title: 'One workspace for jewellery operations', event: 'PRODUCT_PAGE_VISIT', path: '/demo-erp/product' },
  pricing: { title: 'Plans built for growing jewellers', event: 'PRICING_PAGE_VISIT', path: '/demo-erp/pricing' },
  contact: { title: 'Talk to a product specialist', event: 'CONTACT_FORM_SUBMISSION', path: '/demo-erp/contact' },
};

function createId() {
  return crypto.randomUUID();
}

function getStoredId(storage, key) {
  let value = storage.getItem(key);
  if (!value) {
    value = createId();
    storage.setItem(key, value);
  }
  return value;
}

function activityPayload(companyId, visitorId, sessionId, eventType, visitedPage, eventId = createId()) {
  return {
    eventId,
    companyId,
    visitorId,
    sessionId,
    eventType,
    visitedPage,
  };
}

function errorText(error) {
  return error.response?.data?.message || 'The demo activity could not be recorded.';
}

export default function DemoErpPage() {
  const [searchParams] = useSearchParams();
  const requestedCompanyId = searchParams.get('companyId');
  const [companies, setCompanies] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState(searchParams.get('companyId') || '');
  const [visitorId] = useState(() => getStoredId(localStorage, 'marketpulse.demo.visitorId'));
  const [sessionId, setSessionId] = useState(() => getStoredId(sessionStorage, 'marketpulse.demo.sessionId'));
  const [page, setPage] = useState('home');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [enquiry, setEnquiry] = useState({ name: '', email: '' });

  useEffect(() => {
    let active = true;
    listCompanies({ limit: 100, sortBy: 'companyName', sortOrder: 'asc' })
      .then((result) => {
        if (!active) return;
        setCompanies(result.companies);
        const queryCompanyExists = result.companies.some((company) => String(company._id) === requestedCompanyId);
        setSelectedCompany(queryCompanyExists ? requestedCompanyId : String(result.companies[0]?._id || ''));
        setError('');
      })
      .catch((requestError) => {
        if (active) setError(errorText(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [requestedCompanyId]);

  useEffect(() => {
    if (!selectedCompany) return undefined;
    const key = `marketpulse.demo.homepage.${selectedCompany}.${sessionId}`;
    let eventId = sessionStorage.getItem(key);
    if (!eventId) {
      eventId = createId();
      sessionStorage.setItem(key, eventId);
    }
    let active = true;
    recordActivity(activityPayload(selectedCompany, visitorId, sessionId, PAGES.home.event, PAGES.home.path, eventId))
      .then((result) => {
        if (active) {
          setNotice(result.duplicate ? 'This homepage event was already recorded.' : 'Demo homepage visit recorded.');
        }
      })
      .catch((requestError) => {
        if (active) setError(errorText(requestError));
      });
    return () => {
      active = false;
    };
  }, [selectedCompany, sessionId, visitorId]);

  async function track(eventType, visitedPage) {
    if (!selectedCompany) {
      setError('Choose an active company account before recording activity.');
      return null;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await recordActivity(
        activityPayload(selectedCompany, visitorId, sessionId, eventType, visitedPage)
      );
      if (result.duplicate) {
        setNotice('This event was already recorded and did not change the score.');
      } else {
        const score = result.company?.intentScore;
        setNotice(
          score === undefined
            ? 'Visitor event recorded.'
            : `Activity recorded. Company score: ${score}/100 (${result.company.intentClassification}).`
        );
      }
      return result;
    } catch (requestError) {
      setError(errorText(requestError));
      return null;
    } finally {
      setBusy(false);
    }
  }

  function navigateTo(nextPage) {
    setPage(nextPage);
    const activityPage = PAGES[nextPage];
    if (activityPage && nextPage !== 'contact') {
      track(activityPage.event, activityPage.path);
    } else if (nextPage === 'contact') {
      setError('');
      setNotice('The enquiry form records a contact-form event when submitted.');
    }
  }

  async function downloadBrochure() {
    const result = await track('BROCHURE_DOWNLOAD', '/demo-erp/brochure');
    if (!result || result.duplicate) return;
    const brochure = [
      'JewelOS - Demo Product Brochure',
      '',
      'A fictional ERP experience for jewellery retailers, wholesalers, and manufacturers.',
      'This text file is demonstration collateral only.',
    ].join('\n');
    const url = URL.createObjectURL(new Blob([brochure], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'JewelOS-demo-brochure.txt';
    link.click();
    URL.revokeObjectURL(url);
  }

  async function submitEnquiry(event) {
    event.preventDefault();
    const result = await track(PAGES.contact.event, PAGES.contact.path);
    if (result && !result.duplicate) setEnquiry({ name: '', email: '' });
  }

  function startNewSession() {
    const nextSessionId = createId();
    sessionStorage.setItem('marketpulse.demo.sessionId', nextSessionId);
    setSessionId(nextSessionId);
    setPage('home');
    setNotice('A new demo visitor session has started.');
    setError('');
  }

  const activePage = PAGES[page] || PAGES.home;

  return (
    <div className="demo-erp-page">
      <header className="demo-erp-header">
        <Link className="demo-erp-brand" to="/demo-erp"><span><Store size={20} /></span><strong>JewelOS</strong><small>ERP DEMO</small></Link>
        <nav aria-label="Demo ERP pages">
          <button type="button" className={page === 'home' ? 'demo-erp-active' : ''} onClick={() => navigateTo('home')}>Home</button>
          <button type="button" className={page === 'product' ? 'demo-erp-active' : ''} onClick={() => navigateTo('product')}>Product</button>
          <button type="button" className={page === 'pricing' ? 'demo-erp-active' : ''} onClick={() => navigateTo('pricing')}>Pricing</button>
          <button type="button" className={page === 'contact' ? 'demo-erp-active' : ''} onClick={() => navigateTo('contact')}>Contact</button>
        </nav>
        <Link className="company-secondary-button" to="/intent">Intent signals</Link>
      </header>

      <section className="demo-erp-tracker">
        <div><span className="eyebrow"><span className="eyebrow-line" /> TRACKING DEMONSTRATION</span><strong>Simulated account identity</strong><small>Events are authenticated and scored by the MarketPulse API. No real visitor identification is performed.</small></div>
        <label><span>Company account</span><select value={selectedCompany} onChange={(event) => {
          setSelectedCompany(event.target.value);
          setPage('home');
        }} disabled={loading || companies.length === 0}><option value="">Select a company</option>{companies.map((company) => <option key={company._id} value={company._id}>{company.companyName}</option>)}</select></label>
        <button className="company-secondary-button" type="button" onClick={startNewSession}><RotateCcw size={14} /> New session</button>
      </section>

      {(error || notice) && <div className={`company-feedback${error ? ' company-feedback-error' : ''}`} role={error ? 'alert' : 'status'}>{error ? <ShieldAlert size={16} /> : <MonitorPlay size={15} />}<span>{error || notice}</span></div>}

      {loading ? (
        <section className="company-state" role="status">Loading available company accounts...</section>
      ) : companies.length === 0 ? (
        <section className="company-state"><h2>No active companies available</h2><p>Create or assign an active company before running the tracking demonstration.</p><Link className="company-primary-button" to="/companies">Open companies</Link></section>
      ) : (
        <main className="demo-erp-content">
          <section className="demo-erp-hero">
            <div className="demo-erp-hero-copy"><span className="eyebrow">JEWELLERY BUSINESS MANAGEMENT</span><h1>{activePage.title}</h1><p>Bring inventory, orders, customer relationships, and business reporting into one focused workspace.</p><div className="demo-erp-hero-actions"><button className="company-primary-button" type="button" onClick={() => navigateTo('product')}>Explore the platform</button><button className="company-secondary-button" type="button" onClick={() => navigateTo('pricing')}>View pricing</button></div></div>
            <div className="demo-erp-hero-art"><div className="demo-erp-art-ring" /><div className="demo-erp-art-core"><Store size={32} /></div><span>ONE VIEW<br />OF YOUR BUSINESS</span></div>
          </section>

          <section className="demo-erp-feature-grid">
            <article><span><PackageSearch size={18} /></span><h2>Inventory control</h2><p>Keep product, stock, and order information connected.</p></article>
            <article><span><BadgeIndianRupee size={18} /></span><h2>Business visibility</h2><p>Review operational performance with a clear account view.</p></article>
            <article><span><MonitorPlay size={18} /></span><h2>Customer workflows</h2><p>Support day-to-day customer and sales operations.</p></article>
          </section>

          {page === 'product' && <section className="demo-erp-action-panel"><div><span className="eyebrow">PRODUCT INTEREST EVENT</span><h2>Product page visit</h2><p>Opening this page sends a product-visit event worth +10 intent points for the selected company.</p></div><span className="demo-erp-event-tag">+10 per event</span></section>}

          {page === 'pricing' && <section className="demo-erp-action-panel"><div><span className="eyebrow">PRICING INTEREST EVENT</span><h2>Plans for every growth stage</h2><p>Opening this page sends a pricing-visit event worth +20 intent points for the selected company.</p></div><span className="demo-erp-event-tag">+20 per event</span></section>}

          {page === 'contact' && <section className="demo-erp-action-panel demo-erp-contact"><div><span className="eyebrow">CONTACT FORM EVENT</span><h2>Request a conversation</h2><p>Submitting this demo enquiry records a +30 intent event. It does not create a Contact or Lead record.</p></div><form onSubmit={submitEnquiry}><label><span>Name</span><input required maxLength={100} value={enquiry.name} onChange={(event) => setEnquiry({ ...enquiry, name: event.target.value })} /></label><label><span>Email</span><input required type="email" maxLength={254} value={enquiry.email} onChange={(event) => setEnquiry({ ...enquiry, email: event.target.value })} /></label><button className="company-primary-button" type="submit" disabled={busy}><Send size={14} /> Submit demo enquiry</button></form></section>}

          <section className="demo-erp-download">
            <div><Download size={18} /><span><strong>Product brochure</strong><small>Download sample collateral and record a +15 activity.</small></span></div>
            <button className="company-secondary-button" type="button" disabled={busy} onClick={downloadBrochure}><Download size={14} /> Download demo brochure</button>
          </section>
          <p className="demo-erp-footnote">The tracking demo uses a selected company as a simulated identity. Visitor and session IDs are demo identifiers stored in this browser.</p>
        </main>
      )}
    </div>
  );
}
