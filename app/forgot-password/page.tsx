import { Recovery } from "./recovery";
import "./recovery.css";
export const dynamic="force-dynamic";
export const metadata={title:"Account recovery",robots:{index:false}};
export default async function Forgot({searchParams}:{searchParams:Promise<{notice?:string}>}){
  const {notice}=await searchParams;
  return <section className="recoverySite"><div className="wrap recoveryShell">
    <header><span className="micro">[ TNTS // ACCOUNT SECURITY ]</span>
      <h1>Reset your<br/><em>password.</em></h1>
      <p>Use the email address you registered with. Your six-digit code works for 15 minutes.</p>
    </header>
    <Recovery enabled={!!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()} expired={notice==="expired"}/>
  </div></section>;
}
