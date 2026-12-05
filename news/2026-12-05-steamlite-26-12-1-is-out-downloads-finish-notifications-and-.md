---
title: SteamLite 26.12.1 is out - Downloads, finish notifications and a rebuilt Settings
date: 2026-12-05T15:47:58Z
tag: Release
release: v26.12.1
---

SteamLite 26.12.1 is out. It adds a Downloads page that follows your Steam downloads for real, a Windows message when one finishes, and a rebuilt Settings page, along with smoother page animations.

## Downloads

Open **Downloads** in the sidebar. Every game Steam is installing or updating is listed with how much is done, how fast it is going and how long is left, with a graph of the speed. When a download finishes it moves to a history, grouped by day, with what you downloaded this week and your usual speed.

Steam does not write its progress to disk while it downloads, so SteamLite works it out from Steam's own log and the amount of data Steam is writing. It is an estimate, and it follows Steam's own bar closely. If you pause a download in Steam, SteamLite shows it as **Paused** and carries on when you resume. Pausing, resuming and reordering still happen in Steam.

When a game finishes downloading, Windows tells you it is ready to play. You can turn this off in **Settings, Notifications**.

## On the game page and in the library

A game that is downloading shows its progress, speed and time left on its page. Its Play button is greyed out and says **Installing...** until Steam is done, and so is the Play button on its library card. The sidebar shows how many downloads are running.

## A better feel

The cover now flies from the library card into the game page, the banner fades in, and Back plays it in reverse without the library looking like it refreshed. **Settings** has been rebuilt: the list of sections stays still while only the settings scroll, there is a search box, and the page slides when you change section.

On a game page, **Collections** and **Options** are now tabs beside Overview, Achievements and News. In the library you can make a collection with the **New collection** chip and delete one with the **Delete** chip that appears when you open it.

The full list is in the [changelog](https://github.com/imnotfisy/SteamLite/blob/main/CHANGELOG.md).
