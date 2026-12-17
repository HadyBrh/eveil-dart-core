import { TextField, Button, FormControl, Autocomplete } from '@mui/material';

const StateFilter = ({ filterData, setFilterData, auxData, onApply, onClear, onClose }) => (
    <div className="row mb-3">
        <div className="mt-3 col-sm-12 col-md-12 col-lg-12">
            <TextField
                fullWidth
                label="Search by Name"
                value={filterData.search}
                onChange={(e) => setFilterData({ ...filterData, search: e.target.value })}
            />
        </div>

        <div className="mt-3 col-sm-12 col-md-12 col-lg-12">
            <FormControl fullWidth>
                <Autocomplete
                    id="select-country"
                    options={auxData.countries}
                    getOptionLabel={(option) => option.name}
                    value={auxData.countries?.find(c => c.id === filterData.countryId) || null}
                    onChange={(e, value) => setFilterData({ ...filterData, countryId: value?.id })}
                    isOptionEqualToValue={(option, value) => option.id === value.id}
                    renderOption={(props, option) => (
                        <li key={option.id} {...props}>{option.name}</li>
                    )}
                    renderInput={(params) => (
                        <TextField {...params} label="Country" />
                    )}
                />
            </FormControl>
        </div>

        <div className="mt-4 col-12 d-flex justify-content-end gap-2">
            <Button
                variant="contained"
                fullWidth
                color="error"
                onClick={() => {
                    onClear();
                    onClose();
                }}
            >
                Clear
            </Button>

            <Button
                fullWidth
                variant="contained"
                onClick={() => {
                    onApply();
                    onClose();
                }}>
                Apply
            </Button>
        </div>

    </div>
);

export default StateFilter;