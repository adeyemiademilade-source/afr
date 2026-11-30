<?php

namespace Tests\Feature;

use App\Models\ServicePhase;
use App\Models\ServiceType;
use App\Support\SharedCatalog;
use Tests\Feature\AdvisorPortal\AdvisorPortalTestCase;

/**
 * Header Services dropdown: a service type created under a primary category
 * must be listed straight away (`navTypes`), before it has any services.
 * Once a service is assigned, it is listed through that service instead.
 */
class NavServiceTypesTest extends AdvisorPortalTestCase
{
    private function phase(bool $active = true): ServicePhase
    {
        return ServicePhase::create(['name' => 'Grow Plus', 'slug' => 'grow-plus', 'is_active' => $active, 'sort_order' => 5]);
    }

    private function type(?ServicePhase $phase, bool $active = true): ServiceType
    {
        return ServiceType::create(['name' => 'Fresh Type', 'slug' => 'fresh-type', 'service_phase_id' => $phase?->id, 'is_active' => $active]);
    }

    public function test_a_new_type_under_a_category_is_listed_without_any_services(): void
    {
        $this->type($this->phase());

        $nav = SharedCatalog::navTypes();

        $this->assertSame(['Fresh Type'], array_column($nav, 'name'));
        $this->assertSame('Grow Plus', $nav[0]['service_phase']['name']);
        $this->assertTrue($nav[0]['service_phase']['is_active']);
    }

    public function test_assigning_a_service_moves_the_type_into_the_services_list(): void
    {
        $type = $this->type($this->phase());
        SharedCatalog::navTypes(); // warm the cache; saving the service must flush it

        $this->makeService('Brand Audit')->forceFill(['service_type_id' => $type->id])->save();

        $this->assertSame([], SharedCatalog::navTypes());
    }

    public function test_a_type_with_no_category_is_not_listed(): void
    {
        $this->type(null);

        $this->assertSame([], SharedCatalog::navTypes());
    }

    public function test_an_inactive_type_is_not_listed(): void
    {
        $this->type($this->phase(), false);

        $this->assertSame([], SharedCatalog::navTypes());
    }

    public function test_a_type_under_an_inactive_category_is_not_listed(): void
    {
        $this->type($this->phase(false));

        $this->assertSame([], SharedCatalog::navTypes());
    }
}
