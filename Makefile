PLUGIN_NAME := agy-gemini-quota
VERSION := $(shell plutil -extract version raw -o - orca-plugin.json)
ifeq ($(VERSION),)
$(error Could not read the plugin version from orca-plugin.json)
endif
PLUGIN_DIR := dist/v$(VERSION)/$(PLUGIN_NAME)
PLUGIN_FILES := orca-plugin.json README.md LICENSE $(wildcard src/*.mjs)
RELEASE_ZIP := dist/orca-$(PLUGIN_NAME)-v$(VERSION)-macos.zip

.PHONY: package release test
package: $(addprefix $(PLUGIN_DIR)/,$(PLUGIN_FILES))

$(PLUGIN_DIR)/%: %
	mkdir -p $(@D)
	cp -p $< $@

release: $(RELEASE_ZIP).sha256

$(RELEASE_ZIP).sha256: $(RELEASE_ZIP)
	cd $(@D) && shasum -a 256 $(notdir $<) > $(notdir $@)

$(RELEASE_ZIP): $(addprefix $(PLUGIN_DIR)/,$(PLUGIN_FILES))
	/usr/bin/ditto -c -k --norsrc --keepParent $(PLUGIN_DIR) $@

test: package
	orca plugin validate $(PLUGIN_DIR)
	orca plugin test .
