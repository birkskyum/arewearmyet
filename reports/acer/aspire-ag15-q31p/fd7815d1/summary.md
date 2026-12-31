# Hardware report: Acer Aspire AG15-Q31P

| | |
|---|---|
| Manufacturer | Acer |
| Product | Aspire AG15-Q31P |
| SKU | 0000000000000001 |
| Family | Acer Aspire Go 15 |
| Version | V1.06 |
| Baseboard | Kenai Dango_SC1 |
| Firmware | Insyde V1.06 (09/10/2026) |
| Processor | Snapdragon(R) C - C110100 - Qualcomm(R) Kryo(TM) CPU |
| Panel | AUOcfbf |
| Windows | Windows 11 Core 26H2 (build 26300.10253, Arm64) |
| Report | fd7815d1, 2026-12-26, tool 1.4.0 |

## Hardware IDs (CHIDs)

```
   0 MFPS--BvRr-- d2d24a57-8b20-5ec4-93f5-3e69ada31f1a
   1 MFP---BvRr-- 56b2f39a-b2b3-5651-a77e-e06a569322a4
   2 M-P---BvRr-- 51378f54-b659-51e2-b9da-e1be1ac9c873
   3 MFPSmp------ b4822d68-5368-5f20-9222-68c598944272
   4 MFPS-------- 81bba744-eccf-53c3-8abb-0635fb80b65d
   5 MFP--------- f2896c8b-a505-52e1-bf0e-746444dca0d5
   6 M--Smp------ 5b98529d-ab6d-58b0-b05a-148d66053ebe
   7 M--S-------- f19dc290-9eb3-516a-915d-ce23f566c55b
   8 M-P-mp------ f5e1fb2c-4ce2-5bf6-9783-197c63de34ca
   9 M-P--------- 883ce8bd-facc-5e78-bec8-6101e05e2e65
  10 MF--mp------ 5f43cf2b-6b38-5870-956d-2ae8e7c78831
  11 MF---------- ce508d5e-f286-5de1-8afc-2914328eede3
  12 M---------e- 92dcc94d-48f7-5ee8-b9ec-a6393fb7a484
  13 M---mp------ badf628e-8040-59a5-93f0-7af2dd5b95f1
  14 M----------- 1e301734-5d49-5df4-9ed2-aa1c0a9dddda
ext0 MFP--------E ce9e7d8d-4715-58b5-bd1c-ae358a43dd40
ext1 MF---------E dd403f84-c3b1-5438-ac64-45b7b9a0cf55
ext2 M--S-------E 1a7dcdb3-7023-585f-b8ea-4cf29a73957d
```

Fields: M manufacturer, F family, P product, S SKU, m/p baseboard manufacturer/product, B/v/R/r BIOS vendor/version/major/minor, e enclosure, E panel EDID. The same values `systemd-analyze chid` prints; `hwids.json` is ready for systemd's `src/boot/hwids` once the device tree's compatible is filled in.

## Contents

- `acpi/`: 17 ACPI tables (facp, dsdt, ssdt, apic, bgrt, csrt, dbg2, facs, fpdt, gtdt, iort, mcfg, pptt, spcr, tpm2, uefi, xsdt). Disassemble with `iasl -d acpi/dsdt.dat`.
- `smbios/dmi.bin`: the SMBIOS table; read it with `dmidecode --from-dump smbios/dmi.bin`.
- `edid/`: display EDIDs.
- `devices.json`: 231 devices with hardware IDs, ACPI paths, drivers and every property the configuration manager has for them. Binary values are base64.
- `firmware.json`: 168 firmware files in 151 driver packages (the devices' drivers and the extension packages applied to them, marked `extension`), by name, size and SHA-256, with a Microsoft Update Catalog search for each package, and the packages' other files the same way. The firmware itself is not included.
- `drivers/`: the 151 INF files of those packages, which say which device loads which firmware and what settings its driver gets.
- `registry/`: 2567 registry keys. `devices.json` holds each device's own key (Device Parameters, LogConf) and its driver's settings key under Control\Class; `services.json` the drivers' service keys; `system.json` HARDWARE\DESCRIPTION\System (processors, firmware, configuration data), DEVICEMAP, RESOURCEMAP (the memory, interrupts and bus connections each driver was given, decoded beside the raw value), SystemInformation (Windows' own CHIDs) and Secure Boot's state. Binaries over 64 KiB are in `blobs/`.
- `windows.json`: what Windows' tools report: the storage bus and disks, the battery, the power states the firmware offers (`powercfg /a`), the GPU and display modes, network adapters, thermal zones, the TPM, and every third-party package in the driver store.

## Left out for privacy

- System serial number
- System UUID
- Baseboard serial number
- Baseboard asset tag
- Chassis serial number
- Chassis asset tag
- Processor serial number
- SoC serial number in the ACPI tables (SOSN)
- Display serial numbers in EDID
- MSDM ACPI table (holds the Windows product key)
- 69 Bluetooth, printer, drive, network and audio-endpoint devices
- USB serial numbers and MAC addresses in device IDs
- Serial numbers and the system UUID, wherever else they appear
- 17 registry values and properties named as serial numbers, addresses or identifiers
