import { Loader2, PackageOpen, AlertTriangle, Info } from 'lucide-react';
export const Loading = ({ label = 'Loading…' }) => <div className="state"><Loader2 className="spin" size={28} /><p>{label}</p></div>;
export const Empty = ({ title, hint, children }) => <div className="state"><PackageOpen size={32} /><h3>{title}</h3>{hint && <p>{hint}</p>}{children}</div>;
export const ErrorBox = ({ message, onRetry }) => <div className="state err"><AlertTriangle size={32} /><h3>Something went wrong</h3><p>{message}</p>{onRetry && <button className="btn" onClick={onRetry}>Try again</button>}</div>;
export const MockBanner = ({ show, what = 'data' }) => show ? <div className="banner"><Info size={16} /> Showing demo {what}: the backend endpoint could not be reached. Changes will not be saved.</div> : null;
export default Loading;
