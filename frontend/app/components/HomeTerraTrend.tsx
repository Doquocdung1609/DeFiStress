"use client";
import { useEffect, useState } from "react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, type TerraExtendedObservation } from "@/lib/api";

export function HomeTerraTrend() {
  const [rows, setRows] = useState<TerraExtendedObservation[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    api<{ observations: TerraExtendedObservation[] }>("/api/v1/terra/demo/historical-data", { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setRows(data.observations); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);
  if (failed) return <p role="status">Chưa tải được dữ liệu giá UST.</p>;
  if (!rows?.length) return <p role="status">{rows ? "Chưa có chuỗi giá UST." : "Đang tải giá UST…"}</p>;
  return <div className="homeTrend" aria-label="Giá UST theo thời gian UTC">
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={rows}>
        <XAxis dataKey="timestamp" tickFormatter={v => String(v).slice(5, 10)} minTickGap={48} />
        <YAxis width={40} />
        <Tooltip labelFormatter={v => String(v) + " · UTC"} />
        <Line type="linear" name="Giá UST (USD)" dataKey="ust_price" stroke="#0d9488" strokeWidth={2} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  </div>;
}
