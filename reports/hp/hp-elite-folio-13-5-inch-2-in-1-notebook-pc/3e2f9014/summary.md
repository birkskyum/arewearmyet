# Hardware report: HP HP Elite Folio 13.5 inch 2-in-1 Notebook PC

| | |
|---|---|
| Manufacturer | HP |
| Product | HP Elite Folio 13.5 inch 2-in-1 Notebook PC |
| SKU | 3F7F3UT#ABA |
| Family | 103C_5336AN HP Elite Folio |
| Version | 80.10.00 |
| Baseboard | HP 87CD |
| Firmware | HP S97 Ver. 01.07.00 (07/13/2023) |
| Processor | Snapdragon (TM) 8cx Gen 2 @ 3.15 GHz |
| Panel | LGD0663 |
| Windows | Windows 11 Professional 26H2 (build 26300.9974, Arm64) |
| Report | 3e2f9014, 2027-01-01, tool 1.4.0 |

## Hardware IDs (CHIDs)

```
   0 MFPS--BvRr-- 4ea73beb-6c6e-5ad6-b654-d48f877223ef
   1 MFP---BvRr-- a2eaa063-1907-5514-bc10-0cc4cdf222bc
   2 M-P---BvRr-- 8e81348c-7d48-5e2e-89c1-751d19ec6147
   3 MFPSmp------ 07d71f10-9404-550e-9b4e-9d5d96d751a9
   4 MFPS-------- ddce6f67-d17c-5d2c-bdae-3367bf83a698
   5 MFP--------- 61e1a002-d30f-513b-9459-16b90bf7a184
   6 M--Smp------ e7a5adfe-7005-580f-a38f-4cc63900f71a
   7 M--S-------- 6ab8a6a0-6ae1-5295-b098-89536e48b916
   8 M-P-mp------ 3cb0f150-95eb-5cc2-a7c5-1aed08ebe514
   9 M-P--------- c5939aae-809f-512d-a8e2-e41254205322
  10 MF--mp------ bdba264a-0fa5-5f40-a340-dbcc9d6888f2
  11 MF---------- c3088de9-bf64-572a-b801-f10785ab6200
  12 M---------e- f999e8e2-2bed-5ee7-85be-a69096b9544d
  13 M---mp------ 270c1a24-b98c-5d20-b2e2-5a141f04f6dd
  14 M----------- 93f84748-c854-5d6b-b78a-13c2361e0758
ext0 MFP--------E 97461503-7e0e-5144-baf9-4fd669448668
ext1 MF---------E 0d4ce488-1c2e-5061-bf46-462cc33d55dc
ext2 M--S-------E a352744b-15b0-5cfc-8508-608d15ef6878
```

Fields: M manufacturer, F family, P product, S SKU, m/p baseboard manufacturer/product, B/v/R/r BIOS vendor/version/major/minor, e enclosure, E panel EDID. The same values `systemd-analyze chid` prints; `hwids.json` is ready for systemd's `src/boot/hwids` once the device tree's compatible is filled in.

## Contents

- `acpi/`: 14 ACPI tables (facp, dsdt, apic, bgrt, csrt, dbg2, facs, fpdt, gtdt, iort, mcfg, pptt, tpm2, xsdt). Disassemble with `iasl -d acpi/dsdt.dat`.
- `smbios/dmi.bin`: the SMBIOS table; read it with `dmidecode --from-dump smbios/dmi.bin`.
- `edid/`: display EDIDs.
- `devices.json`: 232 devices with hardware IDs, ACPI paths, drivers and every property the configuration manager has for them; 1 without a working driver. Binary values are base64.
- `firmware.json`: 367 firmware files in 142 driver packages (the devices' drivers and the extension packages applied to them, marked `extension`), by name, size and SHA-256, with a Microsoft Update Catalog search for each package, and the packages' other files the same way. The firmware itself is not included.
- `drivers/`: the 142 INF files of those packages, which say which device loads which firmware and what settings its driver gets.
- `registry/`: 3551 registry keys. `devices.json` holds each device's own key (Device Parameters, LogConf) and its driver's settings key under Control\Class; `services.json` the drivers' service keys; `system.json` HARDWARE\DESCRIPTION\System (processors, firmware, configuration data), DEVICEMAP, RESOURCEMAP (the memory, interrupts and bus connections each driver was given, decoded beside the raw value), SystemInformation (Windows' own CHIDs) and Secure Boot's state. Binaries over 64 KiB are in `blobs/`.
- `windows.json`: what Windows' tools report: the storage bus and disks, the battery, the power states the firmware offers (`powercfg /a`), the GPU and display modes, network adapters, thermal zones, the TPM, and every third-party package in the driver store.

## Left out for privacy

- System serial number
- System UUID
- Chassis serial number
- Chassis asset tag
- Battery serial number
- Baseboard serial number
- Baseboard asset tag
- SoC serial number in the ACPI tables (SOSN)
- Display serial numbers in EDID
- MSDM ACPI table (holds the Windows product key)
- 26 Bluetooth, printer, drive, network and audio-endpoint devices
- USB serial numbers and MAC addresses in device IDs
- Serial numbers and the system UUID, wherever else they appear
- 16 registry values and properties named as serial numbers, addresses or identifiers
