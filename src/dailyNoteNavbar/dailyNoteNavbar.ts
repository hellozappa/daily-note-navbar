import { ButtonComponent, Notice, Menu, moment, Keymap } from "obsidian";
import { getDailyNote } from "obsidian-daily-notes-interface";
import { getDailyNoteFile, getDailyNoteIndex, getDatesInWeekByDate } from "../utils";
import { FileOpenType } from "../types";
import { FILE_OPEN_TYPES_MAPPING, FILE_OPEN_TYPES_TO_PANE_TYPE } from "./consts";
import type DailyNoteNavbarPlugin from "../main";

export default class DailyNoteNavbar {
	private weekOffset = 0;
	readonly containerEl: HTMLElement;

	constructor(
		private readonly plugin: DailyNoteNavbarPlugin,
		readonly parentEl: HTMLElement,
		private date: moment.Moment,
	) {
		this.containerEl = parentEl.ownerDocument.createElement("div");
		this.containerEl.addClass("daily-note-navbar");
		this.rerender();
		parentEl.appendChild(this.containerEl);
		parentEl.addClass("daily-note-navbar-host");
	}

	setDate(date: moment.Moment) {
		if (date.isSame(this.date, "day")) return;
		this.date = date;
		this.weekOffset = 0;
	}

	remove() {
		this.containerEl.remove();
		this.parentEl.removeClass("daily-note-navbar-host");
	}

	rerender() {
		const dailyNotes = getDailyNoteIndex();
		this.containerEl.replaceChildren();

		const currentDate = moment();
		const dates = getDatesInWeekByDate(this.date.clone().add(this.weekOffset, "week"), this.plugin.settings.firstDayOfWeek);

		// Previous week button
		new ButtonComponent(this.containerEl)
			.setClass("daily-note-navbar__change-week")
			.setIcon("left-arrow")
			.setTooltip("Previous week")
			.onClick(() => {
				this.weekOffset--;
				this.rerender();
			});

		// Daily note buttons
		for (const date of dates) {
			const dateString = date.format("YYYY-MM-DD");
			const isActive = this.date.format("YYYY-MM-DD") === dateString;
			const isCurrent = currentDate.format("YYYY-MM-DD") === dateString;
			const exists = getDailyNote(date, dailyNotes);
			const stateClass = isActive ? "daily-note-navbar__active" : exists ? "daily-note-navbar__default" : "daily-note-navbar__not-exists";

			const button = new ButtonComponent(this.containerEl)
				.setClass("daily-note-navbar__date")
				.setClass(stateClass)
				.setButtonText(`${date.format(this.plugin.settings.dateFormat)} ${date.date()}`)
				.setTooltip(`${date.format(this.plugin.settings.tooltipDateFormat)}`);
			if (isCurrent) {
				button.setClass("daily-note-navbar__current");
			}

			// Add context menu
			button.buttonEl.onClickEvent((event: MouseEvent) => {
				const paneType = Keymap.isModEvent(event);
				if (paneType && paneType !== true) {
					const openType = FILE_OPEN_TYPES_TO_PANE_TYPE[paneType];
					this.plugin.openDailyNote(date, openType);
				} else if (event.type === "click") {
					const openType = event.ctrlKey ? "New tab" : this.plugin.settings.defaultOpenType;
					// Skip as it is already open
					const isActive = this.date.format("YYYY-MM-DD") === date.format("YYYY-MM-DD");
					if (isActive && openType === "Active") {
						return;
					}
					this.plugin.openDailyNote(date, openType);
				} else if (event.type === "auxclick") {
					this.createContextMenu(event, date);
				}
			});
		}

		// Next week button
		new ButtonComponent(this.containerEl)
			.setClass("daily-note-navbar__change-week")
			.setIcon("right-arrow")
			.setTooltip("Next week")
			.onClick(() => {
				this.weekOffset++;
				this.rerender();
			});
	}

	createContextMenu(event: MouseEvent, date: moment.Moment) {
		const menu = new Menu()

		for (const [openType, itemValues] of Object.entries(FILE_OPEN_TYPES_MAPPING)) {
			menu.addItem(item => item
				.setIcon(itemValues.icon)
				.setTitle(itemValues.title)
				.onClick(async () => {
					this.plugin.openDailyNote(date, openType as FileOpenType);
				}))
		}

		menu.addSeparator();

		menu.addItem(item => item
			.setIcon("copy")
			.setTitle("Copy Obsidian URL")
			.onClick(async () => {
				try {
					const dailyNote = await getDailyNoteFile(date);
					if (!dailyNote) return;
					const filePath = dailyNote.path.slice(0, -(dailyNote.extension.length + 1));
					const vaultName = encodeURIComponent(this.plugin.app.vault.getName());
					const fileName = encodeURIComponent(filePath);
					await navigator.clipboard.writeText(`obsidian://open?vault=${vaultName}&file=${fileName}`);
					new Notice("URL copied to your clipboard");
				} catch (error) {
					console.error("Daily Note Navbar: Could not copy URL", error);
					new Notice("Daily Note Navbar: Could not copy URL");
				}
			}));

		menu.showAtMouseEvent(event)
	}
}
