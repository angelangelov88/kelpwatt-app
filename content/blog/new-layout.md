---
title: "Kelpwatt's new layout: Octopus and Growatt side by side, and Settings split in two"
description: The dashboard now shows Octopus and Growatt side by side, with Power now and today's chart at the top. Settings is now two pages, Automations and Account. Here's where everything went.
date: 2026-12-08 
---

[Kelpwatt](https://kelpwatt.angelov.uk) has a new layout. Nothing it does for you has changed. Your settings, automations and saved details are all where Kelpwatt keeps them, and nothing on your inverter changes with it. What's new is where you find things.

## Why it changed

The dashboard had grown one card at a time, in one long column. To see whether Octopus had planned a slot and whether your battery would charge in it, you scrolled between two cards a page apart. To see what your battery was doing right now, you opened the Growatt app.

Settings had grown the same way: 13 cards on one page, with the rules that change your inverter mixed in with your password and the theme.

The new layout puts things together by what they're for:

- **The dashboard** shows what's happening, and what happens next.
- **Automations** has everything that runs by itself.
- **Account** has your connections, your battery's details and how you sign in.

## The dashboard

![The old dashboard on a computer: one column of cards, starting with Octopus Dispatch Slots.](https://kelpwatt.angelov.uk/images/blog/new-layout-desktop-old.png)

### Now and next, at the top

![The top of the new dashboard on a computer: Power now, the status tiles and today's chart.](https://kelpwatt.angelov.uk/images/blog/new-layout-desktop-new-top.png)

- **Power now:** where your power is going this minute, between your solar panels, home, battery and the grid.
- **Status tiles:** your home battery level, the next charge and the next export on your inverter, whether your car is plugged in and when it charges, and whether automatic charging is on.
- **Today:** a chart of your solar, home, battery and grid power since midnight. Press a line's button to hide or show it.

Each of the three has a **Hide** button if you don't want it. They come from Growatt's own readings, which it updates about every 5 minutes, so they can be a few minutes behind.

### Octopus and Growatt side by side

Below that, the cards are in two columns:

![The new dashboard on a computer, further down: the Octopus column on the left and the Growatt column on the right.](https://kelpwatt.angelov.uk/images/blog/new-layout-desktop-new-columns.png)

- **Octopus**, on the left: when power is cheap or pays. **Dispatch slots**, **Power Down sessions** and **Happy Hours**. **Refresh** at the top reloads all three.
- **Growatt**, on the right: what your battery does. **Charge times**, **Export times** and **Export until battery %**. **Load all** at the top reads your inverter again.

On a phone, or a narrow window, the columns stack, with Octopus first.

![The top of the new dashboard on a phone: the status tiles, then Power now.](https://kelpwatt.angelov.uk/images/blog/new-layout-phone-new.jpg)

![Further down on a phone: the Octopus column comes first, starting with Dispatch slots.](https://kelpwatt.angelov.uk/images/blog/new-layout-phone-new-columns.jpg)

![The old dashboard on a phone: Octopus Dispatch Slots, then the Charge battery card.](https://kelpwatt.angelov.uk/images/blog/new-layout-phone-old.jpg)

### New card names

The Growatt cards are now named after what they set, not after Growatt's modes:

- **Charge battery** is now **Charge times**. The Growatt app calls these times **Battery First**.
- **Export to grid** is now **Export times**. The Growatt app calls these **Grid First**.
- **Export to grid until battery %** is now **Export until battery %**.

The buttons on them haven't changed. A card that a rule fills in says so, with a link to that rule on the Automations page.

## Automations

The new [Automations](https://kelpwatt.angelov.uk/automations) page lists every rule that runs by itself, in two groups:

- **Charging:** Charge in Octopus slots, and Charge during happy hours.
- **Exporting:** Export every evening, Export every day, and Export before happy hours. Your export presets are here too.

Each rule has its switch, a line saying exactly when it runs with your current settings, and its settings underneath. If a rule can't be turned on yet, it says what it needs, with a link.

With Octopus connected, a note at the top explains the one rule all the automatic exports follow: while your car is plugged in, they don't start.

## Account

The new [Account](https://kelpwatt.angelov.uk/account) page has:

- **Connections:** your supplier (Octopus Energy) and your battery (Growatt), each showing whether its details are saved, with buttons to add, replace or remove them.
- **Battery size and power**, which the exports work from.
- **Sign-in:** your password and authenticator app, together.
- **Notifications**, **Appearance** and **Your data**, as before.

## Where did it go?

| Was                                                   | Now                                                                                    |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Settings → Automatic charging                         | Automations → Charge in Octopus slots                                                  |
| Settings → Battery charging settings                  | Automations → Charge in Octopus slots, under its switch                                |
| Settings → Happy hours → Charge during happy hours    | Automations → Charge during happy hours                                                |
| Settings → Happy hours → Export before happy hours    | Automations → Export before happy hours                                                |
| Settings → Automatic export                           | Automations → Export every evening                                                     |
| Settings → Export to grid settings → Export every day | Automations → Export every day                                                         |
| Settings → Export to grid presets                     | Automations → Export presets, or **Edit presets** on the dashboard's Export times card |
| Settings → Your battery                               | Account → Battery size and power                                                       |
| Settings → Growatt and Octopus                        | Account → Connections                                                                  |
| Settings → Password, Authenticator app                | Account → Sign-in                                                                      |
| Settings → Notifications, Appearance, Your data       | Account, unchanged                                                                     |
| Dashboard → Octopus Dispatch Slots                    | Dashboard → Dispatch slots                                                             |
| Dashboard → Charge battery                            | Dashboard → Charge times                                                               |
| Dashboard → Export to grid                            | Dashboard → Export times                                                               |
| Dashboard → Export to grid until battery %            | Dashboard → Export until battery %                                                     |

The menu at the top now has **Dashboard**, **Automations**, **Activity** and **Account**.

## Old links still work

If you've bookmarked the Settings page, or a link to it in an email or one of our older posts, it now opens the Account page. The [blog](https://kelpwatt.angelov.uk/blog) posts have been updated to the new names.

If something isn't where you expect, or you liked it better before, [tell me](https://kelpwatt.angelov.uk/contact).

_Kelpwatt isn't affiliated with Growatt or Octopus Energy._
