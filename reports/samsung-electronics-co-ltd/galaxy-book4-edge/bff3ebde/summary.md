# Hardware report: SAMSUNG ELECTRONICS CO., LTD. Galaxy Book4 Edge

| | |
|---|---|
| Manufacturer | SAMSUNG ELECTRONICS CO., LTD. |
| Product | Galaxy Book4 Edge |
| SKU | GALAXY A5A5-PVQA |
| Family | Galaxy Book4 Edge |
| Version | 1.0 |
| Baseboard | SAMSUNG ELECTRONICS CO., LTD. NP750XQA-KB2BR |
| Firmware | SAMSUNG ELECTRONICS CO., LTD. P00VQA.063.260630.MP.0625 (06/30/2026) |
| Processor | Snapdragon(R) X Plus - X1P42100 - Qualcomm(R) Oryon(TM) CPU |
| Panel | KDB0526 |
| Windows | Windows 11 Core 26H2 (build 26300.10251, Arm64) |
| Report | bff3ebde, 2026-12-27, tool 1.4.0 |

## Hardware IDs (CHIDs)

```
   0 MFPS--BvRr-- 75c11d64-8744-5268-9d0d-73cdddf6264a
   1 MFP---BvRr-- c3ea6d76-16c9-5a17-9259-dbe886309f75
   2 M-P---BvRr-- b47261b2-f034-5025-b47a-46f15a902b3f
   3 MFPSmp------ f40434fb-6ed4-5c54-8618-e90a3a409458
   4 MFPS-------- acdcb1f6-cd95-586a-8985-53d34a34c133
   5 MFP--------- 613d0dcf-9d03-51a3-b87f-ce3fff939dd0
   6 M--Smp------ 2366a1c3-09f7-50c1-a799-a4a1dcb047b2
   7 M--S-------- baf64427-61ed-5f0e-b539-dd38c8a301ca
   8 M-P-mp------ cb9d1032-780b-5f29-83c0-a777bb7bcc1b
   9 M-P--------- 0339244b-ab5d-5c54-a901-344543f4e40c
  10 MF--mp------ cb9d1032-780b-5f29-83c0-a777bb7bcc1b
  11 MF---------- 0339244b-ab5d-5c54-a901-344543f4e40c
  12 M---------e- b5ba5e91-fdc7-52c1-85b5-9a0da49c298f
  13 M---mp------ 5de62073-0991-5bd8-9853-154fd1137f44
  14 M----------- ca0158e4-038b-5a84-8037-1b3cbf948d8a
ext0 MFP--------E fd6f67a6-c61c-5ab0-9159-9b9625d74732
ext1 MF---------E 8b4b8393-4b62-5fb1-a108-726172732ef7
ext2 M--S-------E 08fee157-1d3a-5b3c-8522-27b2fa8439a7
```

Fields: M manufacturer, F family, P product, S SKU, m/p baseboard manufacturer/product, B/v/R/r BIOS vendor/version/major/minor, e enclosure, E panel EDID. The same values `systemd-analyze chid` prints; `hwids.json` is ready for systemd's `src/boot/hwids` once the device tree's compatible is filled in.

## Contents

- `acpi/`: 14 ACPI tables (facp, dsdt, apic, bgrt, csrt, dbg2, facs, fpdt, gtdt, iort, mcfg, pptt, tpm2, xsdt). Disassemble with `iasl -d acpi/dsdt.dat`.
- `smbios/dmi.bin`: the SMBIOS table; read it with `dmidecode --from-dump smbios/dmi.bin`.
- `edid/`: display EDIDs.
- `devices.json`: 269 devices with hardware IDs, ACPI paths, drivers and every property the configuration manager has for them. Binary values are base64.
- `firmware.json`: 326 firmware files in 201 driver packages (the devices' drivers and the extension packages applied to them, marked `extension`), by name, size and SHA-256, with a Microsoft Update Catalog search for each package, and the packages' other files the same way. The firmware itself is not included.
- `drivers/`: the 201 INF files of those packages, which say which device loads which firmware and what settings its driver gets.
- `registry/`: 3467 registry keys. `devices.json` holds each device's own key (Device Parameters, LogConf) and its driver's settings key under Control\Class; `services.json` the drivers' service keys; `system.json` HARDWARE\DESCRIPTION\System (processors, firmware, configuration data), DEVICEMAP, RESOURCEMAP (the memory, interrupts and bus connections each driver was given, decoded beside the raw value), SystemInformation (Windows' own CHIDs) and Secure Boot's state. Binaries over 64 KiB are in `blobs/`.
- `windows.json`: what Windows' tools report: the storage bus and disks, the battery, the power states the firmware offers (`powercfg /a`), the GPU and display modes, network adapters, thermal zones, the TPM, and every third-party package in the driver store.

## Left out for privacy

- System serial number
- System UUID
- Memory serial numbers
- Memory asset tags
- Chassis serial number
- Chassis asset tag
- Processor serial number
- Baseboard serial number
- Baseboard asset tag
- SoC serial number in the ACPI tables (SOSN)
- Display serial numbers in EDID
- MSDM ACPI table (holds the Windows product key)
- 63 Bluetooth, printer, drive, network and audio-endpoint devices
- USB serial numbers and MAC addresses in device IDs
- Serial numbers and the system UUID, wherever else they appear
- 12 registry values and properties named as serial numbers, addresses or identifiers
