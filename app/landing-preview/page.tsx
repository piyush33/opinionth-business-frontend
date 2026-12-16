// The preview route from before launch; the landing now lives at "/".
import { permanentRedirect } from "next/navigation";

export default function Page() {
  permanentRedirect("/");
}
