# Hardware report: Microsoft Corporation Surface Laptop 13.8in 8th Ed Snapdragon

| | |
|---|---|
| Manufacturer | Microsoft Corporation |
| Product | Surface Laptop 13.8in 8th Ed Snapdragon |
| SKU | Surface_Laptop_13_8in_8th_Ed_Snapdragon_2036 |
| Family | Surface |
| Version | 124I:00137T:000M:0000000F:0B:03C:12M:01D:05U:10T:2R:10 |
| Baseboard | Microsoft Corporation Surface Laptop 13.8in 8th Ed Snapdragon |
| Firmware | Microsoft Corporation 8.5140.155 (07/28/2026) |
| Processor | Snapdragon X2 Elite @ 4.03 GHz |
| Panel | SHP1572 |
| Windows | Windows 11 Core 26H1 (build 28000.3782, Arm64) |
| Report | a3d99eba, 2026-12-26, tool 1.4.0 |

## Hardware IDs (CHIDs)

```
   0 MFPS--BvRr-- c40c181f-3e10-51ac-8830-360a686a04ac
   1 MFP---BvRr-- 2a3a43f8-4dd8-5d30-920c-1988ef1a601b
   2 M-P---BvRr-- 8ef547de-2ff7-5b76-ad31-5827842204aa
   3 MFPSmp------ a06ef7f4-e73c-56f3-9afa-7da28627c11a
   4 MFPS-------- a88446d7-76a4-5008-97d2-a2038678b102
   5 MFP--------- 2c4dd6c1-c732-5b43-b974-e82ffc511c58
   6 M--Smp------ f243d477-5d63-5ca5-b0d5-f67b7c7652a6
   7 M--S-------- 4bc647da-0871-56d4-8da8-53f61b7a3767
   8 M-P-mp------ 41931424-2cbe-50cc-a426-7ba09e0c6e4e
   9 M-P--------- e5479a7c-5982-58e2-8953-036b5bddb159
  10 MF--mp------ 88d99974-e7a0-5b48-bb8d-b0805679fa33
  11 MF---------- ca2e5189-1d32-509f-88a0-d4ebcc721899
  12 M---------e- aca387a9-183e-5da9-8f9d-f460c3f50f54
  13 M---mp------ 6cb01d5c-bee3-5b97-8e36-1e879af6e109
  14 M----------- cc0aea32-ad2c-5013-8bed-cede6be8c9f4
ext0 MFP--------E 63358adc-5a3c-5fac-aad8-01f6a188be03
ext1 MF---------E 8e474443-cd10-5105-a1ea-59f46e8c0c69
ext2 M--S-------E c640ce1b-d1fb-5dc5-9dbc-9ab810ce8629
```

Fields: M manufacturer, F family, P product, S SKU, m/p baseboard manufacturer/product, B/v/R/r BIOS vendor/version/major/minor, e enclosure, E panel EDID. The same values `systemd-analyze chid` prints; `hwids.json` is ready for systemd's `src/boot/hwids` once the device tree's compatible is filled in.

## Contents

- `acpi/`: 19 ACPI tables (facp, dsdt, ssdt, apic, bert, bgrt, csrt, dbg2, facs, fpdt, gtdt, iort, mcfg, pptt, rgrt, sdev, spcr, tpm2, xsdt). Disassemble with `iasl -d acpi/dsdt.dat`.
- `smbios/dmi.bin`: the SMBIOS table; read it with `dmidecode --from-dump smbios/dmi.bin`.
- `edid/`: display EDIDs.
- `devices.json`: 293 devices with hardware IDs, ACPI paths, drivers and every property the configuration manager has for them. Binary values are base64.
- `firmware.json`: 468 firmware files in 221 driver packages (the devices' drivers and the extension packages applied to them, marked `extension`), by name, size and SHA-256, with a Microsoft Update Catalog search for each package, and the packages' other files the same way. The firmware itself is not included.
- `drivers/`: the 221 INF files of those packages, which say which device loads which firmware and what settings its driver gets.
- `registry/`: 3708 registry keys. `devices.json` holds each device's own key (Device Parameters, LogConf) and its driver's settings key under Control\Class; `services.json` the drivers' service keys; `system.json` HARDWARE\DESCRIPTION\System (processors, firmware, configuration data), DEVICEMAP, RESOURCEMAP (the memory, interrupts and bus connections each driver was given, decoded beside the raw value), SystemInformation (Windows' own CHIDs) and Secure Boot's state. Binaries over 64 KiB are in `blobs/`.
- `windows.json`: what Windows' tools report: the storage bus and disks, the battery, the power states the firmware offers (`powercfg /a`), the GPU and display modes, network adapters, thermal zones, the TPM, and every third-party package in the driver store.

## Left out for privacy

- Processor serial number
- Battery serial number
- System serial number
- System UUID
- Chassis serial number
- Baseboard serial number
- SoC serial number in the ACPI tables (SOSN)
- Display serial numbers in EDID
- MSDM ACPI table (holds the Windows product key)
- 16 Bluetooth, printer, drive, network and audio-endpoint devices
- The computer and user names, wherever they appear
- Serial numbers and the system UUID, wherever else they appear
- USB serial numbers and MAC addresses in device IDs
- 14 registry values and properties named as serial numbers, addresses or identifiers
