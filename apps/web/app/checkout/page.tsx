import { CheckoutForm } from "../../components/commerce";
import { AuthNotice } from "../../components/notices";
import { serverApi } from "../../lib/server-api";

type Me = { id: string; role: string };

export default async function CheckoutPage() {
  const me = await serverApi<Me>("/auth/me");
  if (!me.data) return <AuthNotice status={me.status} area="the checkout" />;
  return <CheckoutForm />;
}
