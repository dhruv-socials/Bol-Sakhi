"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BeneficiaryRoster } from "@/components/worker/BeneficiaryRoster";
import type { BeneficiaryCategory } from "@/lib/domain/types";
import { useWorker } from "@/lib/client/worker-data";
import { VoiceScreenHint } from "@/lib/client/voice-screen";
import { VOICE_MODE_COPY } from "@/lib/i18n/voice-commands";
import { t } from "@/lib/i18n";
import { Details } from "./_detail";
import { detailHash, openWorkerDetail, useWorkerHash } from "../_offline-route";
import { talkHref, toBeneficiaryView } from "../_data";
import { PageHeading } from "../_ui";

export default function BeneficiariesPage() {
  const { data, sync } = useWorker();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<BeneficiaryCategory | "all">("all");
  const [id] = detailHash(useWorkerHash());
  if (!data) return null;
  if (id) return <Details key={id} id={id} />;

  const beneficiaries = data.beneficiaries.map((b) => toBeneficiaryView(b, data));

  const voiceLang = data.prefs?.responseLang ?? data.me.lang;
  return <>
    <VoiceScreenHint summary={VOICE_MODE_COPY[voiceLang].people({ count: beneficiaries.length })}
      primary={data.centre ? { href: talkHref("registration"), label: t(voiceLang, "beneficiaries.register") } : undefined} />
    <PageHeading title={t(data.me.lang, "beneficiaries.title")} />
    <BeneficiaryRoster lang={data.me.lang} beneficiaries={beneficiaries} query={query} onQueryChange={setQuery}
    category={category} onCategoryChange={setCategory}
    onOpen={(id) => openWorkerDetail(sync.online, "/w/beneficiaries/" + encodeURIComponent(id), router.push)}
    onRegister={data.centre ? () => sync.online ? router.push(talkHref("registration")) : window.location.assign(talkHref("registration")) : undefined} />
  </>;
}
