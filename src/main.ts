import { MarkdownView, Notice, Plugin, TFile, WorkspaceLeaf } from 'obsidian';
import { appHasDailyNotesPluginLoaded } from 'obsidian-daily-notes-interface';
import { DailyNoteNavbarSettings, DEFAULT_SETTINGS, DailyNoteNavbarSettingTab } from './settings';
import { FileOpenType } from './types';
import { getDateFromFileName, getDailyNoteFile } from './utils';
import DailyNoteNavbar from './dailyNoteNavbar/dailyNoteNavbar';

/**
 * This class is the actual Obsidian plugin.
 */
export default class DailyNoteNavbarPlugin extends Plugin {
	settings: DailyNoteNavbarSettings;
	private navbars = new Map<WorkspaceLeaf, DailyNoteNavbar>();
	private refreshFrame: number | null = null;
	private unloaded = false;
	private missingDependencyNotified = false;

	async onload() {
		await this.loadSettings();
		if (this.unloaded) return;
		this.addSettingTab(new DailyNoteNavbarSettingTab(this.app, this));
		const { workspace, vault } = this.app;
		workspace.onLayoutReady(this.queueRefresh);
		this.registerEvent(workspace.on("active-leaf-change", this.queueRefresh));
		this.registerEvent(workspace.on("file-open", this.queueRefresh));
		this.registerEvent(workspace.on("layout-change", this.queueRefresh));
		this.registerEvent(workspace.on("css-change", this.queueRefresh));
		this.registerEvent(vault.on("create", this.queueRefresh));
		this.registerEvent(vault.on("rename", this.queueRefresh));
		this.registerEvent(vault.on("delete", this.queueRefresh));
	}

	onunload() {
		this.unloaded = true;
		if (this.refreshFrame !== null) cancelAnimationFrame(this.refreshFrame);
		for (const navbar of this.navbars.values()) navbar.remove();
		this.navbars.clear();
	}

	// Let Obsidian finish changing the leaf, file, and header before inspecting them.
	private queueRefresh = () => {
		if (this.unloaded || this.refreshFrame !== null) return;
		this.refreshFrame = requestAnimationFrame(() => {
			this.refreshFrame = null;
			this.refreshNavbars();
		});
	};

	private refreshNavbars() {
		const hasDailyNotes = appHasDailyNotesPluginLoaded();
		if (hasDailyNotes) this.missingDependencyNotified = false;

		const retainedLeaves = new Set<WorkspaceLeaf>();
		this.app.workspace.iterateAllLeaves(leaf => {
			const { view } = leaf;
			if (!(view instanceof MarkdownView) || !view.file) return;
			const date = getDateFromFileName(view.file.basename, this.settings.dailyNoteDateFormat);
			if (!date.isValid()) return;
			if (!hasDailyNotes) {
				if (!this.missingDependencyNotified) {
					new Notice("Daily Note Navbar: Enable Daily Notes or Periodic Notes");
					this.missingDependencyNotified = true;
				}
				return;
			}

			// Obsidian does not expose a public API for replacing the title area.
			const header = view.containerEl.querySelector<HTMLElement>(".view-header-title-container");
			if (!header) return;
			const existing = this.navbars.get(leaf);
			if (existing?.parentEl === header && existing.containerEl.parentElement === header) {
				existing.setDate(date);
				existing.rerender();
			} else {
				existing?.remove();
				this.navbars.set(leaf, new DailyNoteNavbar(this, header, date));
			}
			retainedLeaves.add(leaf);
		});

		for (const [leaf, navbar] of this.navbars) {
			if (retainedLeaves.has(leaf)) continue;
			navbar.remove();
			this.navbars.delete(leaf);
		}
	}

	async openDailyNote(date: moment.Moment, openType: FileOpenType) {
		try {
			const dailyNote = await getDailyNoteFile(date);
			if (dailyNote) await this.openFile(dailyNote, openType);
		} catch (error) {
			console.error("Daily Note Navbar: Could not open daily note", error);
			new Notice("Daily Note Navbar: Could not open daily note");
		}
	}

	async openFile(file: TFile, openType: FileOpenType) {
		switch (openType) {
			case "New window":
				await this.app.workspace
					.getLeaf("window")
					.openFile(file, { active: this.settings.setActive });
				return;
			case "New tab":
				await this.app.workspace
					.getLeaf("tab")
					.openFile(file, { active: this.settings.setActive });
				return;
			case "Split right":
				await this.app.workspace
					.getLeaf("split", "vertical")
					.openFile(file, { active: this.settings.setActive });
				return;
			case "Split down":
				await this.app.workspace
					.getLeaf("split", "horizontal")
					.openFile(file, { active: this.settings.setActive });
				return;
			case "Active":
				await this.app.workspace
					.getLeaf()
					.openFile(file, { active: true });
				break;
		}
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
		this.queueRefresh();
	}
}
