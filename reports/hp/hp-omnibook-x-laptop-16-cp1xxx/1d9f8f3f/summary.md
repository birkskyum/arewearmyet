# Hardware report: HP HP OmniBook X Laptop 16-cp1xxx

| | |
|---|---|
| Manufacturer | HP |
| Product | HP OmniBook X Laptop 16-cp1xxx |
| SKU | D3LN7UA#ABA |
| Family | 103C_5335M8 HP OmniBook X |
| Version | ConfigID |
| Baseboard | HP 8F46 |
| Firmware | Qualcomm Technologies Inc., Insyde Inc. F.04 (03/19/2026) |
| Processor | Snapdragon(R) X2 Elite - X2E84100 - Qualcomm Oryon(TM) CPU |
| Panel | SDC4214 |
| Windows | Windows 11 Core 26H1 (build 28000.3782, Arm64) |
| Report | 1d9f8f3f, 2026-12-26, tool 1.4.0 |

## Hardware IDs (CHIDs)

```
   0 MFPS--BvRr-- 181273ec-3ffe-5626-b332-8a93f82ff672
   1 MFP---BvRr-- a5d67507-fcd1-5c31-ab2b-6ad3c850b097
   2 M-P---BvRr-- a2730516-bdb9-540e-b4ab-2e3e473a2d91
   3 MFPSmp------ 5ecfd33f-1a5f-582b-9e2f-6f16a0f14c83
   4 MFPS-------- cbf4ec2e-8666-5974-bffe-313edaa444f1
   5 MFP--------- e30110b2-17f9-5131-9501-00f2da51ddc1
   6 M--Smp------ 7529c454-bd6a-57c1-8f6f-cefcc2368a5e
   7 M--S-------- 1ba2a030-48f3-54d4-87e9-1b4eacc553a4
   8 M-P-mp------ db1ae729-3836-5026-8e09-65a45fe0703e
   9 M-P--------- f3b8372b-39a6-50f5-b242-eddf7422c318
  10 MF--mp------ aa949864-0304-5cec-9104-57c85b68875a
  11 MF---------- 5d43face-6ba8-5d41-8914-12f3410bbcf9
  12 M---------e- f999e8e2-2bed-5ee7-85be-a69096b9544d
  13 M---mp------ 9c4d99de-ba59-506d-a7b5-ffb5b3615f8a
  14 M----------- 93f84748-c854-5d6b-b78a-13c2361e0758
ext0 MFP--------E 420a8740-e9e6-54f5-9df4-2adc4d784406
ext1 MF---------E 167ae9ba-ca8a-55aa-a7f4-50dc014bc932
ext2 M--S-------E 5d83f98f-615c-5b02-b505-0f1c59266d43
```

Fields: M manufacturer, F family, P product, S SKU, m/p baseboard manufacturer/product, B/v/R/r BIOS vendor/version/major/minor, e enclosure, E panel EDID. The same values `systemd-analyze chid` prints; `hwids.json` is ready for systemd's `src/boot/hwids` once the device tree's compatible is filled in.

## Contents

- `acpi/`: 21 ACPI tables (facp, dsdt, ssdt1, ssdt2, ssdt3, apic, bert, bgrt, csrt, dbg2, facs, fpdt, gtdt, iort, mcfg, pptt, sdev, spcr, tpm2, uefi, xsdt). Disassemble with `iasl -d acpi/dsdt.dat`.
- `smbios/dmi.bin`: the SMBIOS table; read it with `dmidecode --from-dump smbios/dmi.bin`.
- `edid/`: display EDIDs.
- `devices.json`: 256 devices with hardware IDs, ACPI paths, drivers and every property the configuration manager has for them. Binary values are base64.
- `firmware.json`: 284 firmware files in 181 driver packages (the devices' drivers and the extension packages applied to them, marked `extension`), by name, size and SHA-256, with a Microsoft Update Catalog search for each package, and the packages' other files the same way. The firmware itself is not included.
- `drivers/`: the 181 INF files of those packages, which say which device loads which firmware and what settings its driver gets.
- `registry/`: 3643 registry keys. `devices.json` holds each device's own key (Device Parameters, LogConf) and its driver's settings key under Control\Class; `services.json` the drivers' service keys; `system.json` HARDWARE\DESCRIPTION\System (processors, firmware, configuration data), DEVICEMAP, RESOURCEMAP (the memory, interrupts and bus connections each driver was given, decoded beside the raw value), SystemInformation (Windows' own CHIDs) and Secure Boot's state. Binaries over 64 KiB are in `blobs/`.
- `windows.json`: what Windows' tools report: the storage bus and disks, the battery, the power states the firmware offers (`powercfg /a`), the GPU and display modes, network adapters, thermal zones, the TPM, and every third-party package in the driver store.

## Left out for privacy

- System serial number
- System UUID
- Baseboard serial number
- Baseboard asset tag
- Chassis serial number
- Chassis asset tag
- Processor serial number
- Memory serial numbers
- Memory asset tags
- Battery serial number
- SoC serial number in the ACPI tables (SOSN)
- Display serial numbers in EDID
- MSDM ACPI table (holds the Windows product key)
- 18 Bluetooth, printer, drive, network and audio-endpoint devices
- USB serial numbers and MAC addresses in device IDs
- Serial numbers and the system UUID, wherever else they appear
- 5 registry values and properties named as serial numbers, addresses or identifiers
