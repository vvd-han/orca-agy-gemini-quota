SWIFTC ?= xcrun swiftc
MACOS_MIN := 13.4
PLUGIN_NAME := agy-gemini-quota
PLUGIN_DIR := dist/$(PLUGIN_NAME)
PLUGIN_FILES := orca-plugin.json README.md LICENSE $(wildcard src/*.mjs)
SWIFT_SOURCES := $(wildcard native/*.swift)
VERSION := $(shell plutil -extract version raw -o - orca-plugin.json)
RELEASE_DIR := dist/release/$(PLUGIN_NAME)
RELEASE_ZIP := dist/orca-$(PLUGIN_NAME)-v$(VERSION)-macos-universal.zip

.PHONY: build package release test
build: bin/read-cc-switch

bin/read-cc-switch: $(SWIFT_SOURCES) Makefile
	mkdir -p $(@D)
	$(SWIFTC) -O $(SWIFT_SOURCES) -o $@

package: $(addprefix $(PLUGIN_DIR)/,$(PLUGIN_FILES) bin/read-cc-switch)

$(PLUGIN_DIR)/%: %
	mkdir -p $(@D)
	cp -p $< $@

release: $(RELEASE_ZIP).sha256

$(RELEASE_ZIP).sha256: $(RELEASE_ZIP)
	cd $(@D) && shasum -a 256 $(notdir $<) > $(notdir $@)

$(RELEASE_ZIP): $(addprefix $(RELEASE_DIR)/,$(PLUGIN_FILES) bin/read-cc-switch)
	/usr/bin/ditto -c -k --norsrc --keepParent $(RELEASE_DIR) $@

$(RELEASE_DIR)/bin/read-cc-switch: dist/native/read-cc-switch-arm64 dist/native/read-cc-switch-x86_64
	mkdir -p $(@D)
	xcrun lipo -create $^ -output $@
	/usr/bin/codesign --force --sign - $@

$(RELEASE_DIR)/%: %
	mkdir -p $(@D)
	cp -p $< $@

dist/native/read-cc-switch-%: $(SWIFT_SOURCES) Makefile
	mkdir -p $(@D)
	$(SWIFTC) -O -target $*-apple-macos$(MACOS_MIN) $(SWIFT_SOURCES) -o $@

test: package
	@set -eu; dir=$$(mktemp -d); trap 'rm -f "$$dir/quota-reader-test"; rmdir "$$dir"' EXIT; \
		$(SWIFTC) native/quota.swift test/quota-reader.test.swift -o "$$dir/quota-reader-test"; \
		"$$dir/quota-reader-test"
	orca plugin validate $(PLUGIN_DIR)
	orca plugin test .
