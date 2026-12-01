import { expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import type { HappyAgentMenusSnapshot, HappyAgentModelOption } from "happy-desktop-state";
import "./theme.css";
import "./styles/button.css";
import "./styles/composer-model-control.css";
import "./styles/icon.css";
import "./styles/tooltip.css";
import "./styles/vector-icon.css";
import { ComposerModelControl } from "./ComposerModelControl";
import { happyAgentComposerModelControlProps } from "./happyAgentComposerModelControl";
import { createRenderer } from "./testing";

const GATEWAY = "Claude (gateway, this agency's key)";
const CHEAP = "Claude Code, cheap model (gateway)";

/** A tenant's catalog as Happy reports it: the signed-in CLI, two lanes of the same harness, and Codex. */
const CATALOG: readonly [string, string, string, readonly string[]][] = [
    ["claude", "claude", "Current CLI", ["default", "opus", "sonnet", "haiku"]],
    ["claude_gw", "claude", GATEWAY, ["default", "opus[1m]", "sonnet", "sonnet[1m]", "haiku"]],
    ["claude_cheap", "claude", CHEAP, ["default", "sonnet", "haiku", "claude-haiku-5-5"]],
    ["codex", "codex", "Current CLI", ["gpt"]],
];

function menusOn(providerId: string, modelId: string, catalog = CATALOG): HappyAgentMenusSnapshot {
    const modelOptions = catalog.flatMap(([id, providerType, providerName, models]) =>
        models.map((model): HappyAgentModelOption => ({
            providerId: id,
            providerType,
            providerName,
            modelId: `claude-code/${model}`,
            name: `Claude Code · ${model}`,
            disabled: false,
            current: id === providerId && `claude-code/${model}` === modelId,
            efforts: [
                { level: "medium", label: "Medium" },
                { level: "high", label: "High" },
            ],
            defaultEffort: "high",
        })),
    );
    return {
        modelOptions,
        effortOptions: [],
        permissionModeOptions: [],
        serviceTierOptions: [],
        currentProviderId: providerId,
        currentModelId: modelId,
        currentAccount: "available",
        currentOption: modelOptions.find((option) => option.current),
        currentEffort: "high",
        currentPermissionMode: "auto",
    };
}

function propsOn(menus: HappyAgentMenusSnapshot) {
    const onModelChange = vi.fn();
    const onEffortChange = vi.fn();
    return {
        props: happyAgentComposerModelControlProps(menus, { onModelChange, onEffortChange }),
        onModelChange,
        onEffortChange,
    };
}

it("lists each lane as one model of its own, on the model that lane serves", () => {
    const { props, onModelChange, onEffortChange } = propsOn(
        menusOn("claude", "claude-code/sonnet"),
    );
    expect(props.services.map((service) => service.id)).toEqual([
        "claude",
        "codex",
        "claude_gw",
        "claude_cheap",
    ]);
    // The signed-in CLI keeps its own models and no longer carries the lanes as accounts.
    expect(props.services[0]!.accounts.map((account) => account.id)).toEqual(["claude"]);
    expect(
        props.services
            .slice(2)
            .map((service) => service.accounts[0]!.models.map((model) => [model.label, model.id])),
    ).toEqual([
        [[GATEWAY, "claude-code/sonnet"]],
        [[CHEAP, "claude-code/claude-haiku-5-5"]],
    ]);
    props.onSelect!({
        service: "claude_gw",
        account: "claude_gw",
        model: "claude-code/sonnet",
        effort: "high",
    });
    expect(onModelChange).toHaveBeenCalledWith({
        providerId: "claude_gw",
        modelId: "claude-code/sonnet",
        effort: "high",
    });
    expect(onEffortChange).not.toHaveBeenCalled();
});

it("keeps a conversation on another model of its lane on that model, named after the lane", () => {
    const { props, onEffortChange, onModelChange } = propsOn(
        menusOn("claude_gw", "claude-code/opus[1m]"),
    );
    expect(props.selection).toMatchObject({ service: "claude_gw", account: "claude_gw" });
    const lane = props.services.find((service) => service.id === "claude_gw")!;
    expect(lane.accounts[0]!.models).toMatchObject([
        { id: "claude-code/opus[1m]", label: `${GATEWAY} · Claude Code · opus[1m]` },
    ]);
    props.onSelect!({ ...props.selection!, effort: "medium" });
    expect(onEffortChange).toHaveBeenCalledWith("medium");
    expect(onModelChange).not.toHaveBeenCalled();
});

it("leaves a lane an ordinary account where it is the only one, or serves none of its models", () => {
    const alone = propsOn(
        menusOn("claude_gw", "claude-code/sonnet", CATALOG.slice(1, 2)),
    ).props;
    expect(alone.services).toHaveLength(1);
    expect(alone.services[0]).not.toHaveProperty("lane");
    const without = propsOn(
        menusOn("claude", "claude-code/opus", [
            CATALOG[0]!,
            ["claude_gw", "claude", GATEWAY, ["default", "sonnet[1m]"]],
        ]),
    ).props;
    expect(without.services.map((service) => service.id)).toEqual(["claude"]);
    expect(without.services[0]!.accounts.map((account) => account.id)).toEqual([
        "claude",
        "claude_gw",
    ]);
});

it("shows the lanes as rows in the open list and names the chosen one on the pill", async () => {
    const onModelChange = vi.fn();
    const view = createRenderer().render(
        () => (
            <div
                className="happy-theme-dark"
                style={{ display: "flex", justifyContent: "flex-end", width: 720, paddingTop: 420 }}
            >
                <ComposerModelControl
                    {...happyAgentComposerModelControlProps(
                        menusOn("claude_cheap", "claude-code/claude-haiku-5-5"),
                        { onModelChange, onEffortChange: vi.fn() },
                    )}
                />
            </div>
        ),
        { width: 760, height: 520, padding: 20 },
    );
    await view.ready();
    const trigger = view.container.querySelector<HTMLButtonElement>(
        '[data-happy-desktop-ui="composer-model-control-trigger"]',
    )!;
    expect(trigger.textContent).toContain(CHEAP);
    await userEvent.click(trigger);
    await userEvent.click(
        view.container.querySelector<HTMLButtonElement>(
            '[data-happy-desktop-ui="composer-model-control-model-setting"]',
        )!,
    );
    const rows = [
        ...view.container.querySelectorAll<HTMLButtonElement>(
            '[data-happy-desktop-ui="composer-model-control-row"]',
        ),
    ];
    const labels = rows.map(
        (row) => row.querySelector(".happy-composer-model-control__name")!.textContent,
    );
    expect(labels.slice(-2)).toEqual([GATEWAY, CHEAP]);
    expect(rows.at(-1)!.getAttribute("aria-pressed")).toBe("true");
    expect(view.container.querySelector('[data-service-header="claude_gw"]')).toBeNull();
    const gateway = rows.at(-2)!;
    const name = gateway.querySelector<HTMLElement>(".happy-composer-model-control__name")!;
    expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth + 1);
    await userEvent.click(gateway);
    expect(onModelChange).toHaveBeenCalledWith({
        providerId: "claude_gw",
        modelId: "claude-code/sonnet",
        effort: "high",
    });
}, 60000);
