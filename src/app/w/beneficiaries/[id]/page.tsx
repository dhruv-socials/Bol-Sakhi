"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { WorkerLoading } from "../../_ui";
import { Details } from "../_detail";

function BeneficiaryRoute() {
  const { id } = useParams<{ id: string }>();
  return <Details key={id} id={id} />;
}

export default function BeneficiaryPage() {
  return <Suspense fallback={<WorkerLoading />}><BeneficiaryRoute /></Suspense>;
}
