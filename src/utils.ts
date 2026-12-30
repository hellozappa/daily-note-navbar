import { moment, TFile } from "obsidian";
import { FirstDayOfWeek } from "./types";
import { createDailyNote, DailyNotesFolderMissingError, getAllDailyNotes, getDailyNote } from 'obsidian-daily-notes-interface';

/**
 * Gets the dates in the entire week that the date is in.
 *
 * @param {moment.Moment} date - The date to get dates for.
 * @returns {moment.Moment[]} Returns the dates in the week.
 */
export function getDatesInWeekByDate(date: moment.Moment, firstDayOfWeek: FirstDayOfWeek): moment.Moment[] {
	const startOfWeek = firstDayOfWeek === "Sunday"
		? date.clone().day(0).startOf("day")
		: date.clone().startOf("isoWeek");

	const daysInWeek = [];
	for (let i = 0; i < 7; i++) {
		daysInWeek.push(startOfWeek.clone().add(i, 'days'));
	}

	return daysInWeek;
}

/**
 * Gets date based on given basename.
 *
 * @param {string} basename - The basename of the file.
 * @param {string} dateFormat - The date format of the filename.
 * @returns {moment.Moment} Returns a Moment that is invalid when the basename does not match.
 */
export function getDateFromFileName(basename: string, dateFormat: string): moment.Moment {
	return moment(basename, dateFormat, true);
}

/**
 * Converts array of strings into record.
 *
 * @param {string[]} arr - The array of strings to convert to record.
 * @return {Record<string, string>} Returns the created record.
 */
export function toRecord(arr: string[]): Record<string, string> {
	const recordObject: Record<string, string> = {};
	arr.forEach(item => recordObject[item] = item)
	return recordObject;
}

export function getDailyNoteIndex(): Record<string, TFile> {
	try {
		return getAllDailyNotes();
	} catch (error) {
		// The first note can still be created when the configured folder is absent.
		if (error instanceof DailyNotesFolderMissingError) return {};
		throw error;
	}
}

/** Opens or creates the daily note for the given date. */
export async function getDailyNoteFile(date: moment.Moment): Promise<TFile | undefined> {
	return getDailyNote(date, getDailyNoteIndex()) ?? await createDailyNote(date);
}
