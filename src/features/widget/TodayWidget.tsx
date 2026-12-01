/**
 * TodayWidget.tsx
 * Android home-screen widget: today's next three tasks (tap the circle to
 * complete, tap the title to open), progress, and a + for quick capture.
 * Rendered by react-native-android-widget in light and dark variants.
 */
import React from "react";
import { FlexWidget, TextWidget } from "react-native-android-widget";
import { Palettes, type Palette } from "@/src/constants/theme";

export type WidgetTask = { id: string; title: string; time?: string; quadrantColor: { light: string; dark: string } };
export type WidgetData = { tasks: WidgetTask[]; done: number; total: number };

type Hex = `#${string}`;
const hex = (c: string) => c as Hex;

function Body({ data, c, scheme }: { data: WidgetData; c: Palette; scheme: "light" | "dark" }) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: "match_parent",
        width: "match_parent",
        flexDirection: "column",
        backgroundColor: hex(c.surface),
        borderRadius: 24,
        padding: 14,
      }}
      accessibilityLabel={`Flow today, ${data.done} of ${data.total} done`}
    >
      <FlexWidget style={{ width: "match_parent", flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
        <FlexWidget style={{ flex: 1, flexDirection: "column" }}>
          <TextWidget text="Today" style={{ fontSize: 16, fontWeight: "700", color: hex(c.textPrimary) }} />
          <TextWidget
            text={data.total ? `${data.done} of ${data.total} done` : "Nothing planned"}
            style={{ fontSize: 12, color: hex(c.textTertiary) }}
          />
        </FlexWidget>
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: "flow://capture" }}
          accessibilityLabel="Capture a task"
          style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: hex(c.primary), justifyContent: "center", alignItems: "center" }}
        >
          <TextWidget text="+" style={{ fontSize: 22, fontWeight: "700", color: hex(c.textOnPrimary) }} />
        </FlexWidget>
      </FlexWidget>

      {data.tasks.length === 0 ? (
        <TextWidget
          text={data.total ? "All done for today. Nice work." : "Tap + to capture your first task."}
          style={{ fontSize: 13, color: hex(c.textSecondary) }}
        />
      ) : (
        data.tasks.map((t) => (
          <FlexWidget key={t.id} style={{ width: "match_parent", flexDirection: "row", alignItems: "center", paddingVertical: 5 }}>
            <FlexWidget
              clickAction="TOGGLE_TASK"
              clickActionData={{ id: t.id }}
              accessibilityLabel={`Complete ${t.title}`}
              style={{
                width: 22,
                height: 22,
                borderRadius: 11,
                borderWidth: 2,
                borderColor: hex(t.quadrantColor[scheme]),
                marginRight: 10,
              }}
            />
            <TextWidget
              clickAction="OPEN_URI"
              clickActionData={{ uri: `flow://task-editor?id=${t.id}` }}
              text={t.time ? `${t.time}  ${t.title}` : t.title}
              maxLines={1}
              truncate="END"
              style={{ fontSize: 14, color: hex(c.textPrimary), width: "match_parent" }}
            />
          </FlexWidget>
        ))
      )}
    </FlexWidget>
  );
}

/** Light and dark renderings for renderWidget / requestWidgetUpdate. */
export function todayWidget(data: WidgetData) {
  return {
    light: <Body data={data} c={Palettes.light} scheme="light" />,
    dark: <Body data={data} c={Palettes.dark} scheme="dark" />,
  };
}
