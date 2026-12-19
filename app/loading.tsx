import { Brand } from "./brand";
export default function Loading() {
  return (
    <div className="wrap message" role="status">
      <Brand className="loadLogo" />
      <span>Loading the summit portal...</span>
    </div>
  );
}
